from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from core.models import Division, ProviderMembership, UserTwoFactorConfig

from .availability import compute_teacher_availability_slots
from .booking_models import (
    BookingStatus,
    DeliveryStatus,
    FreeTrialEligibility,
    FreeTrialStatus,
    LearnPaymentStatus,
    LessonBooking,
    SettlementStatus,
)
from .bookings_service import (
    BookingConflictError,
    cancel_lesson_booking,
    compute_cancellation_refund,
    confirm_lesson_completion,
    create_lesson_booking,
    expire_overdue_bookings,
    report_lesson_noshow,
    request_lesson_reschedule,
    respond_lesson_reschedule,
    teacher_respond_booking,
)
from .models import (
    LearningCategory,
    LessonOffer,
    TeacherAvailabilityRule,
    TeacherProfile,
)

User = get_user_model()


def _next_monday_noon_utc(days_ahead: int = 7) -> datetime:
    now = dj_timezone.now().astimezone(ZoneInfo("UTC"))
    target = (now + timedelta(days=days_ahead)).replace(hour=12, minute=0, second=0, microsecond=0)
    return target


class Phase531BookingEngineTests(APITestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="quran-tajweed",
            name_en="Quran & Tajweed",
            name_ar="القرآن والتجويد",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="teacher_531",
            email="teacher531@example.com",
            password="StrongPassword123!",
            role="PROVIDER",
            is_active=True,
        )
        UserTwoFactorConfig.objects.create(
            user=self.teacher_user,
            is_enabled=True,
            secret_key="JBSWY3DPEHPK3PXP",
        )
        membership = ProviderMembership.objects.create(
            user=self.teacher_user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.teacher = TeacherProfile.objects.create(
            membership=membership,
            display_name="Ustadh Ahmad",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
        )
        # Allow all 7 days 08:00-20:00 UTC for predictable test slots
        for dow in range(7):
            TeacherAvailabilityRule.objects.create(
                teacher=self.teacher,
                day_of_week=dow,
                start_time=time(8, 0),
                end_time=time(20, 0),
                is_active=True,
            )

        self.paid_offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.category,
            title="1-on-1 Tajweed Session",
            duration_minutes=60,
            price_usd=Decimal("50.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.trial_offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.category,
            title="Free 30-Min Trial",
            duration_minutes=30,
            price_usd=Decimal("0.00"),
            is_trial=True,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.child_offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.category,
            title="Kids Quran Class",
            duration_minutes=45,
            price_usd=Decimal("35.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="CHILD",
            is_active=True,
        )

        self.student = User.objects.create_user(
            username="student_531",
            email="student531@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )

    @override_settings(ENABLE_LINK_LEARN_CHILD_BOOKINGS=False)
    def test_child_bookings_server_disabled_in_phase_53(self):
        self.client.force_authenticate(user=self.student)
        start = _next_monday_noon_utc(3)
        resp1 = self.client.post(
            "/api/v2/learn/bookings/",
            {
                "offer_id": self.paid_offer.id,
                "start_utc": start.isoformat(),
                "is_child_learner": True,
            },
            format="json",
        )
        self.assertEqual(resp1.status_code, 403)

        resp2 = self.client.post(
            "/api/v2/learn/bookings/",
            {
                "offer_id": self.child_offer.id,
                "start_utc": start.isoformat(),
                "is_child_learner": False,
            },
            format="json",
        )
        self.assertEqual(resp2.status_code, 403)

    def test_minimum_4h_lead_time_and_availability_filtering(self):
        self.client.force_authenticate(user=self.student)
        too_soon = dj_timezone.now() + timedelta(hours=2)
        resp = self.client.post(
            "/api/v2/learn/bookings/",
            {"offer_id": self.paid_offer.id, "start_utc": too_soon.isoformat()},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

        # Book valid slot and verify compute_teacher_availability_slots excludes it
        valid_start = _next_monday_noon_utc(2)
        booking = create_lesson_booking(student=self.student, offer=self.paid_offer, start_utc=valid_start)
        slots = compute_teacher_availability_slots(
            self.teacher, days=4, viewer_tz="UTC", slot_minutes=60
        )
        slot_starts = {s["start_utc"] for s in slots}
        self.assertNotIn(booking.start_utc.isoformat(), slot_starts)

    def test_free_trial_once_per_relationship_and_restoration(self):
        start1 = _next_monday_noon_utc(3)
        b1 = create_lesson_booking(student=self.student, offer=self.trial_offer, start_utc=start1)
        self.assertEqual(b1.booking_status, BookingStatus.REQUESTED)
        self.assertEqual(b1.payment_status, LearnPaymentStatus.NOT_REQUIRED)

        # Second trial with same teacher fails while first is reserved
        with self.assertRaises(BookingConflictError):
            create_lesson_booking(
                student=self.student,
                offer=self.trial_offer,
                start_utc=start1 + timedelta(hours=2),
            )

        # Teacher declines -> trial restored
        teacher_respond_booking(booking=b1, teacher_user=self.teacher_user, accept=False, reason="Busy")
        elig = FreeTrialEligibility.objects.get(student=self.student, teacher=self.teacher)
        self.assertEqual(elig.status, FreeTrialStatus.RESTORED)

        # Student can book trial again
        b2 = create_lesson_booking(
            student=self.student,
            offer=self.trial_offer,
            start_utc=start1 + timedelta(hours=3),
        )
        # Teacher accepts -> CONFIRMED directly (no card/payment required)
        b2 = teacher_respond_booking(booking=b2, teacher_user=self.teacher_user, accept=True)
        self.assertEqual(b2.booking_status, BookingStatus.CONFIRMED)
        self.assertEqual(b2.payment_status, LearnPaymentStatus.NOT_REQUIRED)

    def test_cancellation_refund_tiers_and_commission_snapshot(self):
        start = _next_monday_noon_utc(5)
        booking = create_lesson_booking(student=self.student, offer=self.paid_offer, start_utc=start)
        self.assertEqual(booking.gross_amount_usd, Decimal("50.00"))
        self.assertEqual(booking.platform_fee_usd, Decimal("4.00"))
        self.assertEqual(booking.teacher_share_usd, Decimal("46.00"))

        booking.booking_status = BookingStatus.CONFIRMED
        booking.payment_status = LearnPaymentStatus.PAID
        booking.save()

        # >= 24h -> 100%
        c1 = compute_cancellation_refund(booking, cancelled_by_role="STUDENT", now=start - timedelta(hours=25))
        self.assertEqual(c1["refund_amount_usd"], Decimal("50.00"))

        # 12h..24h -> 50% refund, retained $25 split 92/8 ($23 teacher / $2 platform)
        c2 = compute_cancellation_refund(booking, cancelled_by_role="STUDENT", now=start - timedelta(hours=18))
        self.assertEqual(c2["refund_amount_usd"], Decimal("25.00"))
        self.assertEqual(c2["retained_platform_fee_usd"], Decimal("2.00"))
        self.assertEqual(c2["retained_teacher_share_usd"], Decimal("23.00"))

        # < 12h -> 0% refund
        c3 = compute_cancellation_refund(booking, cancelled_by_role="STUDENT", now=start - timedelta(hours=6))
        self.assertEqual(c3["refund_amount_usd"], Decimal("0.00"))
        self.assertEqual(c3["retained_teacher_share_usd"], Decimal("46.00"))

        # Teacher cancel -> always 100%
        c4 = compute_cancellation_refund(booking, cancelled_by_role="TEACHER", now=start - timedelta(hours=2))
        self.assertEqual(c4["refund_amount_usd"], Decimal("50.00"))

    def test_reschedule_limit_and_late_cancellation_lock(self):
        start = _next_monday_noon_utc(4)
        booking = create_lesson_booking(student=self.student, offer=self.paid_offer, start_utc=start)
        booking.booking_status = BookingStatus.CONFIRMED
        booking.payment_status = LearnPaymentStatus.PAID
        booking.save()

        # Late reschedule (<24h before start)
        late_now = start - timedelta(hours=10)
        new_start = start + timedelta(days=2)
        req1 = request_lesson_reschedule(
            booking=booking, actor=self.student, proposed_start_utc=new_start, now=late_now
        )
        self.assertTrue(req1.is_late_request)
        self.assertTrue(req1.preserves_cancellation_lock)

        respond_lesson_reschedule(reschedule_req=req1, actor=self.teacher_user, accept=True, now=late_now + timedelta(minutes=5))
        booking.refresh_from_db()
        self.assertEqual(booking.reschedule_count, 1)
        self.assertTrue(booking.late_reschedule_cancellation_lock)

        # Even though new_start is >24h away, cancellation lock preserves 0% refund
        locked_calc = compute_cancellation_refund(booking, cancelled_by_role="STUDENT", now=late_now + timedelta(hours=1))
        self.assertEqual(locked_calc["refund_amount_usd"], Decimal("0.00"))

        # 2nd reschedule succeeds; 3rd fails
        req2 = request_lesson_reschedule(
            booking=booking, actor=self.student, proposed_start_utc=new_start + timedelta(hours=2), now=late_now + timedelta(hours=1)
        )
        respond_lesson_reschedule(reschedule_req=req2, actor=self.teacher_user, accept=True, now=late_now + timedelta(hours=2))
        booking.refresh_from_db()
        self.assertEqual(booking.reschedule_count, 2)

        with self.assertRaises(Exception):
            request_lesson_reschedule(
                booking=booking, actor=self.student, proposed_start_utc=new_start + timedelta(hours=4), now=late_now + timedelta(hours=3)
            )

    def test_completion_settlement_hold_and_20min_noshow(self):
        start = _next_monday_noon_utc(2)
        booking = create_lesson_booking(student=self.student, offer=self.paid_offer, start_utc=start)
        booking.booking_status = BookingStatus.CONFIRMED
        booking.payment_status = LearnPaymentStatus.PAID
        booking.save()

        # Cannot report no-show before start + 20 minutes
        with self.assertRaises(Exception):
            report_lesson_noshow(booking=booking, actor=self.student, reason="Not here", now=start + timedelta(minutes=10))

        # Teacher confirms completion at end_utc + 1h -> settlement hold anchored to max(end_utc, now) + 72h
        confirm_at = booking.end_utc + timedelta(hours=1)
        completed = confirm_lesson_completion(booking=booking, teacher_user=self.teacher_user, now=confirm_at)
        self.assertEqual(completed.booking_status, BookingStatus.COMPLETED)
        self.assertEqual(completed.settlement_status, SettlementStatus.HELD)
        self.assertEqual(completed.settlement_eligible_at, confirm_at + timedelta(hours=72))
        self.assertEqual(completed.dispute_window_ends_at, confirm_at + timedelta(hours=48))

    def test_synchronous_expiration_and_idempotency(self):
        start = _next_monday_noon_utc(3)
        b1 = create_lesson_booking(
            student=self.student,
            offer=self.paid_offer,
            start_utc=start,
            idempotency_key="idem-abc-123",
        )
        b2 = create_lesson_booking(
            student=self.student,
            offer=self.paid_offer,
            start_utc=start,
            idempotency_key="idem-abc-123",
        )
        self.assertEqual(b1.id, b2.id)

        expired = expire_overdue_bookings(teacher=self.teacher, now=b1.acceptance_deadline_at + timedelta(seconds=1))
        self.assertEqual(expired, 1)
        b1.refresh_from_db()
        self.assertEqual(b1.booking_status, BookingStatus.EXPIRED)
