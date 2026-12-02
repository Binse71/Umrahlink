from datetime import time, timedelta
from decimal import Decimal
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from bookings.models import PaymentWebhookEvent
from core.finance import get_provider_balances
from core.models import Division, ProviderMembership, UserTwoFactorConfig

from .booking_models import (
    BookingStatus,
    DeliveryStatus,
    DisputeStatus,
    LearnPaymentStatus,
    SettlementStatus,
)
from .bookings_service import (
    confirm_lesson_completion,
    create_lesson_booking,
    teacher_respond_booking,
)
from .models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile
from .package_models import PackagePaymentStatus, PackageStatus
from .packages_service import create_package_purchase, get_package_balances
from .payments_service import (
    handle_learn_stripe_webhook_event,
    open_learn_dispute,
    process_learn_settlements,
    request_teacher_withdrawal,
)

User = get_user_model()


def _slot(days: int = 5, hour: int = 12):
    return (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=days)).replace(
        hour=hour, minute=0, second=0, microsecond=0
    )


class Phase533StripePaymentsTests(APITestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="quran-pay",
            name_en="Quran",
            name_ar="القرآن",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="pay_teacher",
            email="payteacher@example.com",
            password="StrongPassword123!",
            role="PROVIDER",
            is_active=True,
        )
        UserTwoFactorConfig.objects.create(
            user=self.teacher_user,
            is_enabled=True,
            secret_key="JBSWY3DPEHPK3PXP",
        )
        m = ProviderMembership.objects.create(
            user=self.teacher_user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.teacher = TeacherProfile.objects.create(
            membership=m,
            display_name="Ustadh Pay",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
        )
        for dow in range(7):
            TeacherAvailabilityRule.objects.create(
                teacher=self.teacher,
                day_of_week=dow,
                start_time=time(8, 0),
                end_time=time(20, 0),
                is_active=True,
            )
        self.offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.category,
            title="Paid Lesson",
            duration_minutes=60,
            price_usd=Decimal("50.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.pkg_offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.category,
            title="4-Lesson Pack",
            duration_minutes=60,
            price_usd=Decimal("160.00"),
            regular_unit_price_usd=Decimal("50.00"),
            is_trial=False,
            package_lessons_count=4,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.student = User.objects.create_user(
            username="pay_student",
            email="paystudent@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )

    @patch("learn.payments_service.create_checkout_session")
    def test_booking_checkout_webhook_settlement_and_withdrawal(self, mock_checkout):
        mock_checkout.return_value = {
            "id": "cs_test_learn_1",
            "url": "https://checkout.stripe.com/pay/cs_test_learn_1",
            "payment_intent": "pi_test_learn_1",
        }
        booking = create_lesson_booking(student=self.student, offer=self.offer, start_utc=_slot(4, 10))
        booking = teacher_respond_booking(booking=booking, teacher_user=self.teacher_user, accept=True)
        self.assertEqual(booking.booking_status, BookingStatus.ACCEPTED_AWAITING_PAYMENT)

        self.client.force_authenticate(user=self.student)
        resp = self.client.post(f"/api/v2/learn/bookings/{booking.id}/checkout/", {"payment_method": "CARD"}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["session_id"], "cs_test_learn_1")

        # Amount mismatch is rejected
        bad_resp = handle_learn_stripe_webhook_event(
            stripe_event={"id": "evt_bad_1", "type": "checkout.session.completed"},
            stripe_event_id="evt_bad_1",
            stripe_event_type="checkout.session.completed",
            stripe_object={
                "id": "cs_test_learn_1",
                "amount_total": 100,
                "metadata": {"division": "LEARN", "learn_target_type": "BOOKING", "learn_booking_id": str(booking.id)},
            },
            mapped_event_type=PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED,
        )
        self.assertEqual(bad_resp.status_code, 400)

        # Valid webhook confirms booking & records PENDING balance ($46.00)
        ok_resp = handle_learn_stripe_webhook_event(
            stripe_event={"id": "evt_ok_1", "type": "checkout.session.completed"},
            stripe_event_id="evt_ok_1",
            stripe_event_type="checkout.session.completed",
            stripe_object={
                "id": "cs_test_learn_1",
                "payment_intent": "pi_test_learn_1",
                "amount_total": 5000,
                "metadata": {"division": "LEARN", "learn_target_type": "BOOKING", "learn_booking_id": str(booking.id)},
            },
            mapped_event_type=PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED,
        )
        self.assertEqual(ok_resp.status_code, 200)

        # Duplicate webhook is idempotently ignored
        dup_resp = handle_learn_stripe_webhook_event(
            stripe_event={"id": "evt_ok_1", "type": "checkout.session.completed"},
            stripe_event_id="evt_ok_1",
            stripe_event_type="checkout.session.completed",
            stripe_object={"id": "cs_test_learn_1", "metadata": {"division": "LEARN", "learn_target_type": "BOOKING", "learn_booking_id": str(booking.id)}},
            mapped_event_type=PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED,
        )
        self.assertTrue(dup_resp.data.get("duplicate"))

        booking.refresh_from_db()
        self.assertEqual(booking.booking_status, BookingStatus.CONFIRMED)
        self.assertEqual(booking.payment_status, LearnPaymentStatus.PAID)
        bal = get_provider_balances(self.teacher_user, Division.LEARN)
        self.assertEqual(Decimal(bal["pending"]), Decimal("46.00"))

        # Complete lesson -> held for 72h -> not released at +24h -> released at +73h
        confirm_at = booking.end_utc + timedelta(minutes=10)
        booking = confirm_lesson_completion(booking=booking, teacher_user=self.teacher_user, now=confirm_at)
        self.assertEqual(process_learn_settlements(now=confirm_at + timedelta(hours=24)), 0)
        self.assertEqual(process_learn_settlements(now=confirm_at + timedelta(hours=73)), 1)

        booking.refresh_from_db()
        self.assertEqual(booking.settlement_status, SettlementStatus.RELEASED)
        self.assertEqual(booking.delivery_status, DeliveryStatus.DELIVERED)
        bal_after = get_provider_balances(self.teacher_user, Division.LEARN)
        self.assertEqual(Decimal(bal_after["available"]), Decimal("46.00"))

        # Withdrawal < $25 rejected; >= $25 accepted
        with self.assertRaises(Exception):
            request_teacher_withdrawal(teacher_user=self.teacher_user, amount_usd=Decimal("10.00"))
        wr = request_teacher_withdrawal(teacher_user=self.teacher_user, amount_usd=Decimal("30.00"))
        self.assertEqual(wr.amount, Decimal("30.00"))

    def test_package_webhook_activation_and_48h_dispute_freeze(self):
        pkg = create_package_purchase(student=self.student, offer=self.pkg_offer)
        self.assertEqual(pkg.status, PackageStatus.PENDING_PAYMENT)

        handle_learn_stripe_webhook_event(
            stripe_event={"id": "evt_pkg_1", "type": "checkout.session.completed"},
            stripe_event_id="evt_pkg_1",
            stripe_event_type="checkout.session.completed",
            stripe_object={
                "id": "cs_pkg_1",
                "amount_total": 16000,
                "metadata": {"division": "LEARN", "learn_target_type": "PACKAGE", "learn_package_id": str(pkg.id)},
            },
            mapped_event_type=PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED,
        )
        pkg.refresh_from_db()
        self.assertEqual(pkg.status, PackageStatus.ACTIVE)
        self.assertEqual(pkg.payment_status, PackagePaymentStatus.PAID)
        self.assertEqual(get_package_balances(pkg)["available"], 4)

        # Dispute window check
        booking = create_lesson_booking(student=self.student, offer=self.offer, start_utc=_slot(3, 14))
        booking.booking_status = BookingStatus.CONFIRMED
        booking.payment_status = LearnPaymentStatus.PAID
        booking.save()
        confirm_at = booking.end_utc + timedelta(minutes=5)
        booking = confirm_lesson_completion(booking=booking, teacher_user=self.teacher_user, now=confirm_at)

        # After 48h -> rejected
        with self.assertRaises(Exception):
            open_learn_dispute(
                booking=booking, student=self.student, reason="Too late", now=confirm_at + timedelta(hours=49)
            )
        # Within 48h -> freezes settlement
        open_learn_dispute(
            booking=booking, student=self.student, reason="Teacher disconnected early", now=confirm_at + timedelta(hours=10)
        )
        booking.refresh_from_db()
        self.assertEqual(booking.dispute_status, DisputeStatus.OPEN)
        self.assertEqual(booking.settlement_status, SettlementStatus.FROZEN)

    @override_settings(LINK_LEARN_CRON_SECRET="cron-secret-xyz")
    def test_cron_endpoints_auth(self):
        r1 = self.client.post("/api/v2/learn/internal/expire-overdue/")
        self.assertEqual(r1.status_code, 403)
        r2 = self.client.post(
            "/api/v2/learn/internal/expire-overdue/",
            HTTP_X_LEARN_CRON_SECRET="cron-secret-xyz",
        )
        self.assertEqual(r2.status_code, 200)
