from datetime import time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from core.models import Division, ProviderMembership, UserTwoFactorConfig

from .booking_models import BookingStatus, DeliveryStatus, LearnPaymentStatus
from .bookings_service import create_lesson_booking
from .meet_models import LessonMeeting, TeacherGoogleAuth
from .meet_service import decrypt_google_token, encrypt_google_token
from .models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile

User = get_user_model()


class Phase534GoogleMeetClassroomTests(APITestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="meet-cat",
            name_en="Quran",
            name_ar="القرآن",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="meet_teacher",
            email="meetteacher@example.com",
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
            display_name="Ustadh Meet",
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
            title="Live Tajweed Class",
            duration_minutes=60,
            price_usd=Decimal("45.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.student = User.objects.create_user(
            username="meet_student",
            email="meetstudent@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        self.stranger = User.objects.create_user(
            username="meet_stranger",
            email="stranger@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        start = (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=2)).replace(
            hour=14, minute=0, second=0, microsecond=0
        )
        self.booking = create_lesson_booking(student=self.student, offer=self.offer, start_utc=start)
        self.booking.booking_status = BookingStatus.CONFIRMED
        self.booking.payment_status = LearnPaymentStatus.PAID
        self.booking.save()

    def test_fernet_token_encryption_and_status_privacy(self):
        raw = "1//0gFakeRefreshTokenSecret"
        enc = encrypt_google_token(raw)
        self.assertNotEqual(enc, raw)
        self.assertNotIn(raw, enc)
        self.assertEqual(decrypt_google_token(enc), raw)

        TeacherGoogleAuth.objects.create(
            teacher=self.teacher,
            google_email="ustadh@gmail.com",
            encrypted_refresh_token=enc,
            is_connected=True,
        )
        self.client.force_authenticate(user=self.teacher_user)
        resp = self.client.get("/api/v2/learn/teacher/google/status/")
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["is_connected"])
        self.assertNotIn("encrypted_refresh_token", resp.data)

    def test_manual_meet_link_validation_and_classroom_access(self):
        self.client.force_authenticate(user=self.teacher_user)
        # Reject non-Google-Meet URL
        bad = self.client.post(
            f"/api/v2/learn/bookings/{self.booking.id}/meet-link/",
            {"meet_url": "https://zoom.us/j/123456789"},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)

        # Accept valid Google Meet URL
        ok = self.client.post(
            f"/api/v2/learn/bookings/{self.booking.id}/meet-link/",
            {"meet_url": "https://meet.google.com/abc-defg-hij"},
            format="json",
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["status"], LessonMeeting.Status.READY)

        # Stranger blocked from classroom
        self.client.force_authenticate(user=self.stranger)
        stranger_resp = self.client.get(f"/api/v2/learn/bookings/{self.booking.id}/classroom/")
        self.assertEqual(stranger_resp.status_code, 403)

        # Student sees Meet URL and can check in
        self.client.force_authenticate(user=self.student)
        stu_resp = self.client.get(f"/api/v2/learn/bookings/{self.booking.id}/classroom/")
        self.assertEqual(stu_resp.status_code, 200)
        self.assertEqual(stu_resp.data["meeting"]["meet_url"], "https://meet.google.com/abc-defg-hij")

        chk = self.client.post(f"/api/v2/learn/bookings/{self.booking.id}/checkin/")
        self.assertEqual(chk.status_code, 200)
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.delivery_status, DeliveryStatus.IN_PROGRESS)
