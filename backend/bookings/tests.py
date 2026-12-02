import hashlib
import hmac
import json
import time
from decimal import Decimal
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import ProviderProfile
from bookings.models import (
    PRICING_POLICY_V1_LEGACY,
    PRICING_POLICY_V2_PROVIDER_8PCT,
    Booking,
    PaymentWebhookEvent,
)
from bookings.stripe_gateway import (
    StripeConfigurationError,
    StripeSignatureError,
    amount_to_minor_units,
    construct_event,
)
from bookings.views import expire_requested_bookings, map_stripe_session_to_event, map_stripe_webhook_type_to_event
from marketplace.models import Service
from notifications.models import Notification
from payouts.models import PayoutLedger


class StripeGatewayTests(SimpleTestCase):
    def test_amount_to_minor_units(self):
        self.assertEqual(amount_to_minor_units(amount=Decimal("1")), 100)
        self.assertEqual(amount_to_minor_units(amount=Decimal("12.34")), 1234)

    @override_settings(STRIPE_WEBHOOK_SECRET="")
    def test_construct_event_without_secret_fails_closed(self):
        payload = b'{"type":"checkout.session.completed","data":{"object":{"id":"cs_test_1"}}}'
        with self.assertRaises(StripeConfigurationError):
            construct_event(payload=payload, signature_header="")

    @override_settings(STRIPE_WEBHOOK_SECRET="whsec_test")
    def test_construct_event_with_invalid_signature_fails(self):
        payload = b'{"type":"checkout.session.completed"}'
        with self.assertRaises(StripeSignatureError):
            construct_event(payload=payload, signature_header="t=123,v1=invalid")


class StripeMappingTests(SimpleTestCase):
    def test_map_stripe_session_to_event(self):
        self.assertEqual(
            map_stripe_session_to_event(payment_status="paid", session_status="complete"),
            "PAYMENT_SUCCEEDED",
        )
        self.assertEqual(
            map_stripe_session_to_event(payment_status="unpaid", session_status="expired"),
            "PAYMENT_FAILED",
        )
        self.assertIsNone(map_stripe_session_to_event(payment_status="unpaid", session_status="open"))

    def test_map_stripe_webhook_type_to_event(self):
        self.assertEqual(map_stripe_webhook_type_to_event("checkout.session.completed"), "PAYMENT_SUCCEEDED")
        self.assertEqual(map_stripe_webhook_type_to_event("payment_intent.payment_failed"), "PAYMENT_FAILED")
        self.assertEqual(map_stripe_webhook_type_to_event("charge.refunded"), "PAYMENT_REFUNDED")
        self.assertIsNone(map_stripe_webhook_type_to_event("invoice.paid"))


class BookingPolicyTests(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.customer = user_model.objects.create_user(
            username="customer-test",
            email="customer-test@example.com",
            password="pass1234",
            role="CUSTOMER",
        )
        provider_user = user_model.objects.create_user(
            username="provider-test",
            email="provider-test@example.com",
            password="pass1234",
            role="PROVIDER",
        )
        self.provider = ProviderProfile.objects.create(
            user=provider_user,
            professional_name="Provider Test",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_BADAL,
            title="Test Service",
            description="Test description",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("100.00"),
        )

    def test_booking_sets_24h_acceptance_deadline_on_create(self):
        before = timezone.now()
        booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
        )
        self.assertIsNotNone(booking.acceptance_deadline_at)
        delta_hours = (booking.acceptance_deadline_at - before).total_seconds() / 3600
        self.assertGreaterEqual(delta_hours, 23.9)
        self.assertLessEqual(delta_hours, 24.1)

    def test_expire_requested_booking_cancels_and_refunds_held_escrow(self):
        booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            escrow_status=Booking.EscrowStatus.HELD,
        )
        booking.acceptance_deadline_at = timezone.now() - timedelta(minutes=5)
        booking.save(update_fields=["acceptance_deadline_at", "updated_at"])

        expire_requested_bookings(Booking.objects.filter(id=booking.id))
        booking.refresh_from_db()

        self.assertEqual(booking.status, Booking.Status.CANCELLED)
        self.assertEqual(booking.escrow_status, Booking.EscrowStatus.REFUNDED)

    @patch("bookings.views.create_refund")
    @patch("bookings.views.retrieve_checkout_session")
    def test_expire_requested_booking_triggers_stripe_refund_for_checkout_session(
        self,
        mock_retrieve_checkout_session,
        mock_create_refund,
    ):
        booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            escrow_status=Booking.EscrowStatus.HELD,
            payment_reference="cs_test_123",
        )
        booking.acceptance_deadline_at = timezone.now() - timedelta(minutes=5)
        booking.save(update_fields=["acceptance_deadline_at", "updated_at"])

        mock_retrieve_checkout_session.return_value = {"id": "cs_test_123", "payment_intent": "pi_test_123"}
        mock_create_refund.return_value = {"id": "re_test_123", "status": "succeeded"}

        expire_requested_bookings(Booking.objects.filter(id=booking.id))
        booking.refresh_from_db()

        self.assertEqual(booking.status, Booking.Status.CANCELLED)
        self.assertEqual(booking.escrow_status, Booking.EscrowStatus.REFUNDED)
        mock_retrieve_checkout_session.assert_called_once_with(session_id="cs_test_123")
        mock_create_refund.assert_called_once_with(
            payment_intent="pi_test_123",
            charge="",
            reason="requested_by_customer",
        )


class UmrahBadalEvidenceWorkflowTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.customer = user_model.objects.create_user(
            username="customer-evidence",
            email="customer-evidence@example.com",
            password="pass1234",
            role="CUSTOMER",
        )
        provider_user = user_model.objects.create_user(
            username="provider-evidence",
            email="provider-evidence@example.com",
            password="pass1234",
            role="PROVIDER",
        )
        self.provider = ProviderProfile.objects.create(
            user=provider_user,
            professional_name="Provider Evidence",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_BADAL,
            title="Evidence Service",
            description="Evidence flow",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("100.00"),
        )
        self.booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            status=Booking.Status.IN_PROGRESS,
            escrow_status=Booking.EscrowStatus.HELD,
        )

    def _video(self, name: str) -> SimpleUploadedFile:
        return SimpleUploadedFile(name, b"fake-video-bytes", content_type="video/mp4")

    def test_customer_cannot_confirm_completion_before_all_evidence_uploaded(self):
        self.client.force_authenticate(user=self.customer)
        response = self.client.post(f"/api/bookings/{self.booking.id}/confirm_completion/", data={}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_provider_can_upload_required_evidence_and_customer_can_confirm(self):
        self.client.force_authenticate(user=self.provider.user)
        for stage in ["MIQAT", "TAWAF", "SAYII", "CUTTING_HAIR"]:
            upload_response = self.client.post(
                f"/api/bookings/{self.booking.id}/upload_umrah_badal_evidence/",
                data={"evidence_type": stage, "video_upload": self._video(f"{stage.lower()}.mp4")},
                format="multipart",
            )
            self.assertEqual(upload_response.status_code, 201)

        self.client.force_authenticate(user=self.customer)
        confirm_response = self.client.post(f"/api/bookings/{self.booking.id}/confirm_completion/", data={}, format="json")
        self.assertEqual(confirm_response.status_code, 200)
        self.assertIsNotNone(confirm_response.data["customer_completed_confirmed_at"])


class UmrahBadalBookingCreationValidationTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.customer = user_model.objects.create_user(
            username="customer-create",
            email="customer-create@example.com",
            password="pass1234",
            role="CUSTOMER",
        )
        provider_user = user_model.objects.create_user(
            username="provider-create",
            email="provider-create@example.com",
            password="pass1234",
            role="PROVIDER",
        )
        self.provider = ProviderProfile.objects.create(
            user=provider_user,
            professional_name="Provider Create",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_BADAL,
            title="Create Service",
            description="Create flow",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("120.00"),
        )

    def test_umrah_badal_booking_requires_new_identity_fields(self):
        self.client.force_authenticate(user=self.customer)
        response = self.client.post(
            "/api/bookings/",
            data={"service": self.service.id},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("umrah_badal_reason", response.data)
        self.assertIn("umrah_badal_for_name", response.data)
        self.assertIn("umrah_badal_paid_by_name", response.data)
        self.assertIn("umrah_badal_relationship", response.data)

    def test_umrah_badal_booking_can_be_created_when_fields_are_provided(self):
        self.client.force_authenticate(user=self.customer)
        response = self.client.post(
            "/api/bookings/",
            data={
                "service": self.service.id,
                "umrah_badal_reason": "DECEASED",
                "umrah_badal_for_name": "Abdullah Ali",
                "umrah_badal_paid_by_name": "Mohammed Ali",
                "umrah_badal_relationship": "SON",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["umrah_badal_reason"], "DECEASED")
        self.assertEqual(response.data["umrah_badal_for_name"], "Abdullah Ali")
        self.assertEqual(response.data["umrah_badal_paid_by_name"], "Mohammed Ali")
        self.assertEqual(response.data["umrah_badal_relationship"], "SON")


def _sign_stripe_payload(payload_bytes: bytes, secret: str, timestamp: int = None) -> str:
    ts = int(timestamp if timestamp is not None else time.time())
    signed_payload = f"{ts}.{payload_bytes.decode('utf-8')}".encode("utf-8")
    sig = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    return f"t={ts},v1={sig}"


@override_settings(STRIPE_WEBHOOK_SECRET="whsec_phase1_test_secret", STRIPE_WEBHOOK_TOLERANCE=300)
class StripeWebhookSecurityTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.customer = User.objects.create_user(
            username="sec_cust",
            email="sec_cust@example.com",
            password="Password123!",
            role=User.Role.CUSTOMER,
        )
        self.provider_user = User.objects.create_user(
            username="sec_prov",
            email="sec_prov@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.provider = ProviderProfile.objects.create(
            user=self.provider_user,
            professional_name="Security Provider",
            city="Makkah",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_ASSISTANT,
            title="Assistant Service",
            description="Assistance",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("100.00"),
            currency="USD",
        )
        self.booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            payment_reference="cs_test_sec_1",
        )

    def _post_webhook(self, event_dict: dict, signature: str = None, secret: str = "whsec_phase1_test_secret"):
        raw = json.dumps(event_dict).encode("utf-8")
        headers = {}
        if signature is not None:
            headers["HTTP_STRIPE_SIGNATURE"] = signature
        else:
            headers["HTTP_STRIPE_SIGNATURE"] = _sign_stripe_payload(raw, secret)
        return self.client.post("/api/bookings/webhook/", data=raw, content_type="application/json", **headers)

    def _checkout_completed_event(self, event_id="evt_test_1", amount_total=10000, currency="usd", payment_status="paid", booking_id=None):
        bid = self.booking.id if booking_id is None else booking_id
        return {
            "id": event_id,
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "id": "cs_test_sec_1",
                    "object": "checkout.session",
                    "payment_status": payment_status,
                    "status": "complete",
                    "currency": currency,
                    "amount_total": amount_total,
                    "client_reference_id": str(self.booking.reference),
                    "metadata": {
                        "booking_id": str(bid),
                        "booking_reference": str(self.booking.reference),
                    },
                }
            },
        }

    def test_unauthenticated_internal_event_bypass_is_rejected(self):
        response = self.client.post(
            "/api/bookings/webhook/",
            data={"booking_id": self.booking.id, "event_type": "PAYMENT_SUCCEEDED"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_missing_signature_is_rejected(self):
        raw = json.dumps(self._checkout_completed_event()).encode("utf-8")
        response = self.client.post("/api/bookings/webhook/", data=raw, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_invalid_signature_is_rejected(self):
        response = self._post_webhook(self._checkout_completed_event(), signature="t=12345,v1=deadbeef")
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_expired_signature_is_rejected(self):
        event = self._checkout_completed_event()
        raw = json.dumps(event).encode("utf-8")
        expired_sig = _sign_stripe_payload(raw, "whsec_phase1_test_secret", timestamp=int(time.time()) - 1000)
        response = self._post_webhook(event, signature=expired_sig)
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    @override_settings(STRIPE_WEBHOOK_SECRET="")
    def test_missing_webhook_secret_fails_closed(self):
        raw = json.dumps(self._checkout_completed_event()).encode("utf-8")
        response = self.client.post("/api/bookings/webhook/", data=raw, content_type="application/json")
        self.assertEqual(response.status_code, 503)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_valid_signed_webhook_marks_booking_held_and_deduplicates_replay(self):
        event = self._checkout_completed_event(event_id="evt_valid_1")
        r1 = self._post_webhook(event)
        self.assertEqual(r1.status_code, 200)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.HELD)
        self.assertEqual(PaymentWebhookEvent.objects.filter(stripe_event_id="evt_valid_1", processed=True).count(), 1)
        notif_count = Notification.objects.filter(user=self.customer).count()

        r2 = self._post_webhook(event)
        self.assertEqual(r2.status_code, 200)
        self.assertTrue(r2.data.get("duplicate"))
        self.assertEqual(PaymentWebhookEvent.objects.filter(stripe_event_id="evt_valid_1").count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.customer).count(), notif_count)

    def test_incorrect_amount_is_rejected(self):
        event = self._checkout_completed_event(event_id="evt_bad_amt", amount_total=100)
        response = self._post_webhook(event)
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)
        self.assertFalse(PaymentWebhookEvent.objects.filter(stripe_event_id="evt_bad_amt", processed=True).exists())

    def test_incorrect_currency_is_rejected(self):
        event = self._checkout_completed_event(event_id="evt_bad_cur", currency="eur")
        response = self._post_webhook(event)
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_incorrect_booking_association_is_rejected(self):
        other_booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            payment_reference="cs_other",
        )
        event = self._checkout_completed_event(event_id="evt_bad_booking")
        event["data"]["object"]["metadata"]["booking_id"] = str(other_booking.id)
        response = self._post_webhook(event)
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        other_booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)
        self.assertEqual(other_booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_unpaid_session_does_not_grant_paid_access(self):
        event = self._checkout_completed_event(event_id="evt_unpaid", payment_status="unpaid")
        response = self._post_webhook(event)
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_no_payment_required_on_positive_booking_is_rejected(self):
        event = self._checkout_completed_event(event_id="evt_npr", payment_status="no_payment_required")
        response = self._post_webhook(event)
        self.assertEqual(response.status_code, 400)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.UNPAID)

    def test_refund_and_delayed_out_of_order_success_event(self):
        self.assertEqual(self._post_webhook(self._checkout_completed_event(event_id="evt_pay_1")).status_code, 200)
        refund_event = {
            "id": "evt_ref_1",
            "type": "charge.refunded",
            "data": {
                "object": {
                    "id": "ch_test_1",
                    "payment_intent": "pi_test_1",
                    "currency": "usd",
                    "amount": 10000,
                    "metadata": {
                        "booking_id": str(self.booking.id),
                        "booking_reference": str(self.booking.reference),
                    },
                }
            },
        }
        self.assertEqual(self._post_webhook(refund_event).status_code, 200)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.REFUNDED)
        self.assertEqual(self.booking.status, Booking.Status.CANCELLED)

        # Delayed PAYMENT_SUCCEEDED arriving after refund must NOT revert REFUNDED to HELD.
        delayed_event = self._checkout_completed_event(event_id="evt_pay_delayed")
        self.assertEqual(self._post_webhook(delayed_event).status_code, 200)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.escrow_status, Booking.EscrowStatus.REFUNDED)

    @patch("bookings.views.retrieve_checkout_session")
    def test_repeated_stripe_verify_does_not_duplicate_notifications(self, mock_retrieve):
        mock_retrieve.return_value = {
            "id": "cs_test_sec_1",
            "object": "checkout.session",
            "payment_status": "paid",
            "status": "complete",
            "currency": "usd",
            "amount_total": 10000,
            "client_reference_id": str(self.booking.reference),
            "metadata": {
                "booking_id": str(self.booking.id),
                "booking_reference": str(self.booking.reference),
            },
        }
        self.client.force_authenticate(user=self.customer)
        r1 = self.client.post(f"/api/bookings/{self.booking.id}/stripe_verify/", data={}, format="json")
        self.assertEqual(r1.status_code, 200)
        notif_count = Notification.objects.filter(user=self.customer).count()

        r2 = self.client.post(f"/api/bookings/{self.booking.id}/stripe_verify/", data={}, format="json")
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(Notification.objects.filter(user=self.customer).count(), notif_count)
        self.assertFalse(PayoutLedger.objects.filter(booking=self.booking).exists())


class FinancialPolicyAlignmentTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.customer = User.objects.create_user(
            username="fin_cust",
            email="fin_cust@example.com",
            password="Password123!",
            role=User.Role.CUSTOMER,
        )
        self.provider_user = User.objects.create_user(
            username="fin_prov",
            email="fin_prov@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.provider = ProviderProfile.objects.create(
            user=self.provider_user,
            professional_name="Financial Provider",
            city="Makkah",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_ASSISTANT,
            title="Financial Service",
            description="Test",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("100.00"),
            currency="USD",
        )

    def test_v2_8pct_provider_deducted_commission_and_earnings(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.post("/api/bookings/", data={"service": self.service.id}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["pricing_policy_version"], PRICING_POLICY_V2_PROVIDER_8PCT)
        self.assertEqual(res.data["subtotal_amount"], "100.00")
        self.assertEqual(res.data["platform_fee"], "8.00")
        self.assertEqual(res.data["processing_fee_amount"], "0.00")
        self.assertEqual(res.data["total_amount"], "100.00")
        self.assertEqual(res.data["provider_net_amount"], "92.00")

        booking = Booking.objects.get(id=res.data["id"])
        booking.status = Booking.Status.COMPLETED
        booking.escrow_status = Booking.EscrowStatus.RELEASED
        booking.save()
        from payouts.services import sync_payout_ledger_for_booking
        ledger = sync_payout_ledger_for_booking(booking=booking)
        self.assertEqual(ledger.gross_amount, Decimal("100.00"))
        self.assertEqual(ledger.platform_fee, Decimal("8.00"))
        self.assertEqual(ledger.net_amount, Decimal("92.00"))

    def test_historical_v1_booking_is_preserved_without_recalculation(self):
        legacy_booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            pricing_policy_version=PRICING_POLICY_V1_LEGACY,
            subtotal_amount=Decimal("100.00"),
            platform_fee=Decimal("4.00"),
            total_amount=Decimal("104.00"),
            escrow_status=Booking.EscrowStatus.HELD,
        )
        self.client.force_authenticate(user=self.customer)
        res = self.client.get(f"/api/bookings/{legacy_booking.id}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["pricing_policy_version"], PRICING_POLICY_V1_LEGACY)
        self.assertEqual(res.data["platform_fee"], "4.00")
        self.assertEqual(res.data["total_amount"], "104.00")
        self.assertEqual(res.data["provider_net_amount"], "96.00")

    def test_decimal_rounding_and_client_tampering_rejected(self):
        odd_service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_ASSISTANT,
            title="Odd Price Service",
            description="Test",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("33.33"),
            currency="USD",
        )
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(
            "/api/bookings/",
            data={
                "service": odd_service.id,
                "subtotal_amount": "1.00",
                "platform_fee": "0.00",
                "total_amount": "1.00",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["subtotal_amount"], "33.33")
        self.assertEqual(res.data["platform_fee"], "2.67")
        self.assertEqual(res.data["total_amount"], "33.33")
        self.assertEqual(res.data["provider_net_amount"], "30.66")
