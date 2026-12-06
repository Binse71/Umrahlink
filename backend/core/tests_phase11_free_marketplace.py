import hashlib
import hmac
import json
import time
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import ProviderProfile, User
from bookings.models import (
    PRICING_POLICY_V2_PROVIDER_8PCT,
    PRICING_POLICY_V3_FREE_DIRECT,
    Booking,
)
from core.models import LedgerEntry, PlatformContribution, ProviderMembership, UserTwoFactorConfig
from core.totp import compute_totp
from learn.booking_models import BookingStatus, LearnPaymentStatus, LessonBooking
from learn.models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile
from learn.package_models import PackagePurchase, PackageStatus
from marketplace.models import Service
from requests_div.models import ProfessionalProfile, RequestCategory, RequestOrder, RequestService


def _sign_stripe(payload: bytes, secret: str) -> str:
    ts = str(int(time.time()))
    signed = f"{ts}.{payload.decode('utf-8')}".encode("utf-8")
    sig = hmac.new(secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    return f"t={ts},v1={sig}"


class Phase11FreeMarketplaceTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.customer = User.objects.create_user(
            username="p11_cust", email="p11_cust@example.com", password="Password123!", role=User.Role.CUSTOMER
        )
        self.provider_user = User.objects.create_user(
            username="p11_prov", email="p11_prov@example.com", password="Password123!", role=User.Role.CUSTOMER
        )
        self.umrah_profile = ProviderProfile.objects.create(
            user=self.provider_user,
            country="SA",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        ProviderMembership.objects.create(
            user=self.provider_user, division="UMRAH", status=ProviderMembership.Status.APPROVED
        )
        self.service = Service.objects.create(
            provider=self.umrah_profile,
            title="Ziyarah Makkah",
            service_type=Service.ServiceType.ZIYARAH_GUIDE,
            ziyarah_places=["Jabal al-Nour"],
            price_amount=Decimal("100.00"),
            is_active=True,
        )

    def test_new_umrah_booking_is_zero_commission_direct_and_legacy_preserved(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(
            "/api/bookings/",
            {
                "service": self.service.id,
                "ziyarah_place": "Jabal al-Nour",
                "travel_date": (timezone.now().date() + timedelta(days=5)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        booking = Booking.objects.get(id=res.data["id"])
        self.assertEqual(booking.pricing_policy_version, PRICING_POLICY_V3_FREE_DIRECT)
        self.assertEqual(booking.platform_fee, Decimal("0.00"))
        self.assertEqual(booking.escrow_status, Booking.EscrowStatus.DIRECT_ARRANGEMENT)

        # Legacy Stripe checkout endpoint is blocked for v3_free_direct
        pay_res = self.client.post(f"/api/bookings/{booking.id}/stripe_initialize/", {}, format="json")
        self.assertEqual(pay_res.status_code, 400)

        # Provider accepts -> chat opens without platform payment
        self.client.force_authenticate(user=self.provider_user)
        acc = self.client.post(
            f"/api/bookings/{booking.id}/update_status/",
            {"status": Booking.Status.ACCEPTED},
            format="json",
        )
        self.assertEqual(acc.status_code, 200)
        booking.refresh_from_db()
        self.assertTrue(booking.can_open_chat())

        # Both confirm completion -> COMPLETED without creating ledger entries
        self.assertEqual(
            self.client.post(f"/api/bookings/{booking.id}/confirm_completion/", {}, format="json").status_code,
            200,
        )
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(
            self.client.post(f"/api/bookings/{booking.id}/confirm_completion/", {}, format="json").status_code,
            200,
        )
        booking.refresh_from_db()
        self.assertEqual(booking.status, Booking.Status.COMPLETED)
        self.assertEqual(LedgerEntry.objects.filter(provider=self.provider_user).count(), 0)

        # Historical v2 booking keeps its 8% fee
        legacy = Booking.objects.create(
            customer=self.customer,
            provider=self.umrah_profile,
            service=self.service,
            ziyarah_place="Jabal al-Nour",
            pricing_policy_version=PRICING_POLICY_V2_PROVIDER_8PCT,
            escrow_status=Booking.EscrowStatus.HELD,
            subtotal_amount=Decimal("100.00"),
        )
        self.assertEqual(legacy.platform_fee, Decimal("8.00"))

    def test_learn_direct_lesson_confirms_on_accept_and_package_activates_without_ledger(self):
        learn_m = ProviderMembership.objects.create(
            user=self.provider_user, division="LEARN", status=ProviderMembership.Status.APPROVED
        )
        cat = LearningCategory.objects.create(slug="quran", name_en="Qur'an", is_active=True)
        teacher = TeacherProfile.objects.create(
            membership=learn_m,
            display_name="Ustadh Ali",
            gender=TeacherProfile.Gender.MALE,
            application_status=TeacherProfile.ApplicationStatus.APPROVED,
            is_discoverable=True,
            timezone="UTC",
        )
        offer = LessonOffer.objects.create(
            teacher=teacher,
            category=cat,
            title="1-on-1 Tajweed",
            duration_minutes=60,
            price_usd=Decimal("30.00"),
            is_active=True,
        )
        pkg_offer = LessonOffer.objects.create(
            teacher=teacher,
            category=cat,
            title="4-Lesson Tajweed Pack",
            duration_minutes=60,
            price_usd=Decimal("100.00"),
            regular_unit_price_usd=Decimal("30.00"),
            package_lessons_count=4,
            is_active=True,
        )
        start = timezone.now() + timedelta(days=2)
        day_start = start.replace(hour=0, minute=0, second=0, microsecond=0)
        TeacherAvailabilityRule.objects.create(
            teacher=teacher,
            day_of_week=day_start.weekday(),
            start_time="00:00:00",
            end_time="23:59:00",
            is_active=True,
        )

        self.client.force_authenticate(user=self.customer)
        b_res = self.client.post(
            "/api/v2/learn/bookings/",
            {"offer_id": offer.id, "start_utc": start.isoformat()},
            format="json",
        )
        self.assertEqual(b_res.status_code, 201, b_res.data)
        lesson = LessonBooking.objects.get(id=b_res.data["id"])
        self.assertEqual(lesson.pricing_policy_version, "v3_free_direct")
        self.assertEqual(lesson.payment_status, LearnPaymentStatus.DIRECT_PAYMENT)
        self.assertEqual(lesson.platform_fee_usd, Decimal("0.00"))

        # Teacher accepts -> immediately CONFIRMED (no AWAITING_PAYMENT) and calls Meet provisioning
        UserTwoFactorConfig.objects.create(
            user=self.provider_user,
            secret_key="JBSWY3DPEHPK3PXP",
            is_enabled=True,
            is_mandatory=True,
            verified_at=timezone.now(),
        )
        self.client.force_authenticate(user=self.provider_user)
        with patch("learn.meet_service.provision_google_calendar_meet") as mocked_meet:
            resp = self.client.post(
                f"/api/v2/learn/teacher/bookings/{lesson.id}/respond/",
                {"accept": True},
                format="json",
            )
            self.assertEqual(resp.status_code, 200, resp.data)
            mocked_meet.assert_called_once()

        lesson.refresh_from_db()
        self.assertEqual(lesson.booking_status, BookingStatus.CONFIRMED)
        self.assertEqual(lesson.payment_status, LearnPaymentStatus.DIRECT_PAYMENT)

        # Student cannot invoke legacy checkout on v3_free_direct
        self.client.force_authenticate(user=self.customer)
        chk = self.client.post(f"/api/v2/learn/bookings/{lesson.id}/checkout/", {}, format="json")
        self.assertEqual(chk.status_code, 400)

        # Direct package request + teacher activation
        pkg_res = self.client.post("/api/v2/learn/packages/", {"offer_id": pkg_offer.id}, format="json")
        self.assertEqual(pkg_res.status_code, 201, pkg_res.data)
        pkg = PackagePurchase.objects.get(id=pkg_res.data["id"])
        self.assertEqual(pkg.pricing_policy_version, "v3_free_direct")

        self.client.force_authenticate(user=self.provider_user)
        act = self.client.post(f"/api/v2/learn/packages/{pkg.id}/activate/", {}, format="json")
        self.assertEqual(act.status_code, 200, act.data)
        pkg.refresh_from_db()
        self.assertEqual(pkg.status, PackageStatus.ACTIVE)

    def test_requests_fixed_order_confirms_without_checkout(self):
        req_m = ProviderMembership.objects.create(
            user=self.provider_user, division="REQUESTS", status=ProviderMembership.Status.APPROVED
        )
        cat = RequestCategory.objects.create(slug="tech", name_en="Technology & Development", is_active=True)
        prof = ProfessionalProfile.objects.create(
            membership=req_m,
            display_name="Studio X",
            application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            is_discoverable=True,
        )
        svc = RequestService.objects.create(
            provider=prof,
            category=cat,
            title="Web Audit",
            description="Full audit",
            base_price_usd=Decimal("150.00"),
            delivery_days=5,
            is_active=True,
        )
        self.client.force_authenticate(user=self.customer)
        o_res = self.client.post(
            "/api/v2/requests/orders/",
            {"service_id": svc.id, "requirements_submitted": "Audit please"},
            format="json",
        )
        self.assertEqual(o_res.status_code, 201, o_res.data)
        order = RequestOrder.objects.get(id=o_res.data["id"])
        self.assertEqual(order.pricing_policy_version, "v3_free_direct")
        self.assertEqual(order.platform_fee_usd, Decimal("0.00"))

        self.client.force_authenticate(user=self.provider_user)
        acc = self.client.post(f"/api/v2/requests/provider/orders/{order.id}/respond/", {"accept": True}, format="json")
        self.assertEqual(acc.status_code, 200, acc.data)
        order.refresh_from_db()
        self.assertEqual(order.order_status, RequestOrder.OrderStatus.IN_PROGRESS)

    @override_settings(STRIPE_WEBHOOK_SECRET="whsec_p11_test", CONTRIBUTIONS_LIVE_ENABLED=False)
    def test_contribution_isolation_webhook_and_2fa_recovery_codes(self):
        # Live checkout is gated when CONTRIBUTIONS_LIVE_ENABLED=False
        chk = self.client.post(
            "/api/v2/contributions/checkout/",
            {"amount_usd": 20, "contribution_type": "ONE_TIME"},
            format="json",
        )
        self.assertEqual(chk.status_code, 503)

        contrib = PlatformContribution.objects.create(
            user=self.customer,
            contributor_email=self.customer.email,
            contribution_type=PlatformContribution.ContributionType.ONE_TIME,
            amount_usd=Decimal("20.00"),
            idempotency_key="contrib-test-1",
        )
        payload = json.dumps(
            {
                "type": "checkout.session.completed",
                "data": {
                    "object": {
                        "payment_status": "paid",
                        "payment_intent": "pi_contrib_1",
                        "metadata": {
                            "purpose": "PLATFORM_CONTRIBUTION",
                            "contribution_id": str(contrib.id),
                        },
                    }
                },
            }
        ).encode("utf-8")
        wh = self.client.post(
            "/api/v2/contributions/webhook/",
            data=payload,
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE=_sign_stripe(payload, "whsec_p11_test"),
        )
        self.assertEqual(wh.status_code, 200)
        contrib.refresh_from_db()
        self.assertEqual(contrib.status, PlatformContribution.Status.CONFIRMED)
        self.assertEqual(LedgerEntry.objects.count(), 0)

        # 2FA setup + verify returns 8 recovery codes and blocks code replay
        self.client.force_authenticate(user=self.provider_user)
        setup_res = self.client.post("/api/v2/auth/2fa/setup/", {}, format="json")
        self.assertEqual(setup_res.status_code, 200)
        code = compute_totp(setup_res.data["secret"])
        ver_res = self.client.post("/api/v2/auth/2fa/verify/", {"code": code}, format="json")
        self.assertEqual(ver_res.status_code, 200)
        self.assertEqual(len(ver_res.data["recovery_codes"]), 8)

        # Replay of the same TOTP code is blocked
        replay_res = self.client.post("/api/v2/auth/2fa/verify/", {"code": code}, format="json")
        self.assertEqual(replay_res.status_code, 400)
