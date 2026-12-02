from datetime import time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from core.models import Division, ProviderMembership, UserTwoFactorConfig

from .booking_models import BookingStatus, LearnPaymentStatus
from .bookings_service import confirm_lesson_completion, create_lesson_booking
from .models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile

User = get_user_model()


class Phase54StudentFamilyReviewsMessagingTests(APITestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="p54-cat",
            name_en="Islamic Studies",
            name_ar="الدراسات الإسلامية",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="p54_teacher",
            email="p54teacher@example.com",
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
            display_name="Ustadh Phase54",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
            child_teaching_approved=False,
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
            title="Adult Tafsir",
            duration_minutes=60,
            price_usd=Decimal("40.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.child_offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.category,
            title="Youth Quran",
            duration_minutes=30,
            price_usd=Decimal("25.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="CHILD",
            is_active=True,
        )
        self.student = User.objects.create_user(
            username="p54_student",
            email="p54student@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        self.stranger = User.objects.create_user(
            username="p54_stranger",
            email="p54stranger@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )

    @override_settings(ENABLE_LINK_LEARN_CHILD_BOOKINGS=True)
    def test_learner_profiles_and_child_teacher_safeguarding(self):
        self.client.force_authenticate(user=self.student)
        # Child profile without guardian consent rejected
        bad = self.client.post(
            "/api/v2/learn/learners/",
            {"display_name": "Little Yusuf", "age_group": "CHILD", "guardian_consent_accepted": False},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)

        ok = self.client.post(
            "/api/v2/learn/learners/",
            {"display_name": "Little Yusuf", "age_group": "CHILD", "birth_year": 2016, "guardian_consent_accepted": True},
            format="json",
        )
        self.assertEqual(ok.status_code, 201)

        start = (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=3)).replace(
            hour=11, minute=0, second=0, microsecond=0
        )
        # Teacher not child_teaching_approved -> 403
        blocked = self.client.post(
            "/api/v2/learn/bookings/",
            {"offer_id": self.child_offer.id, "start_utc": start.isoformat(), "is_child_learner": True},
            format="json",
        )
        self.assertEqual(blocked.status_code, 403)

        # Approve teacher for child teaching -> succeeds
        self.teacher.child_teaching_approved = True
        self.teacher.save()
        allowed = self.client.post(
            "/api/v2/learn/bookings/",
            {
                "offer_id": self.child_offer.id,
                "start_utc": start.isoformat(),
                "is_child_learner": True,
                "learner_display_name": "Little Yusuf",
            },
            format="json",
        )
        self.assertEqual(allowed.status_code, 201)

    def test_verified_reviews_and_participant_messaging(self):
        start = (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=2)).replace(
            hour=15, minute=0, second=0, microsecond=0
        )
        booking = create_lesson_booking(student=self.student, offer=self.offer, start_utc=start)
        booking.booking_status = BookingStatus.CONFIRMED
        booking.payment_status = LearnPaymentStatus.PAID
        booking.save()

        # Stranger blocked from messaging
        self.client.force_authenticate(user=self.stranger)
        self.assertEqual(self.client.get(f"/api/v2/learn/bookings/{booking.id}/messages/").status_code, 403)

        # Student and teacher exchange messages
        self.client.force_authenticate(user=self.student)
        m1 = self.client.post(
            f"/api/v2/learn/bookings/{booking.id}/messages/",
            {"body": "Assalamu alaikum Ustadh, looking forward to class."},
            format="json",
        )
        self.assertEqual(m1.status_code, 201)

        # Cannot review before completion
        r_early = self.client.post(
            f"/api/v2/learn/bookings/{booking.id}/review/",
            {"rating": 5, "comment": "Great"},
            format="json",
        )
        self.assertEqual(r_early.status_code, 409)

        # Complete lesson -> review succeeds and updates teacher rating_average
        confirm_lesson_completion(booking=booking, teacher_user=self.teacher_user, now=booking.end_utc + timedelta(minutes=5))
        r_ok = self.client.post(
            f"/api/v2/learn/bookings/{booking.id}/review/",
            {"rating": 5, "comment": "Very clear explanation!"},
            format="json",
        )
        self.assertEqual(r_ok.status_code, 201)

        self.teacher.refresh_from_db()
        self.assertEqual(self.teacher.total_reviews, 1)
        self.assertEqual(self.teacher.rating_average, Decimal("5.00"))
