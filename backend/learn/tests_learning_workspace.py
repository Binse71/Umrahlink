from datetime import time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from core.models import Division, PrivateDocument, ProviderMembership, UserTwoFactorConfig

from .booking_models import BookingStatus, LearnPaymentStatus
from .bookings_service import create_lesson_booking
from .models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile

User = get_user_model()


class Phase5LearningWorkspaceTests(APITestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="ws-cat",
            name_en="Quran",
            name_ar="القرآن",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="ws_teacher",
            email="wsteacher@example.com",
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
            display_name="Ustadh Workspace",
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
            title="Hifz Coaching",
            duration_minutes=60,
            price_usd=Decimal("40.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.student = User.objects.create_user(
            username="ws_student",
            email="wsstudent@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        self.stranger = User.objects.create_user(
            username="ws_stranger",
            email="wsstranger@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        start = (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=2)).replace(
            hour=10, minute=0, second=0, microsecond=0
        )
        self.booking = create_lesson_booking(student=self.student, offer=self.offer, start_utc=start)
        self.booking.booking_status = BookingStatus.CONFIRMED
        self.booking.payment_status = LearnPaymentStatus.PAID
        self.booking.save()

    def test_goals_homework_revisions_private_notes_and_resources(self):
        # Teacher cannot assign goal to unrelated stranger
        self.client.force_authenticate(user=self.teacher_user)
        unrel = self.client.post(
            "/api/v2/learn/goals/",
            {"student_id": self.stranger.id, "title": "Unauthorized"},
            format="json",
        )
        self.assertEqual(unrel.status_code, 403)

        # Teacher creates goal + homework + visible note + private teacher note + resource
        g = self.client.post(
            "/api/v2/learn/goals/",
            {"student_id": self.student.id, "title": "Memorize Surah Al-Mulk", "progress_percent": 20},
            format="json",
        )
        self.assertEqual(g.status_code, 201)
        goal_id = g.data["id"]

        hw = self.client.post(
            "/api/v2/learn/homework/",
            {
                "student_id": self.student.id,
                "booking_id": self.booking.id,
                "goal_id": goal_id,
                "title": "Recite Verses 1-10",
                "instructions": "Focus on Madd rules.",
            },
            format="json",
        )
        self.assertEqual(hw.status_code, 201)
        hw_id = hw.data["id"]

        self.client.post(
            f"/api/v2/learn/bookings/{self.booking.id}/notes/",
            {"content": "Good Makharij today.", "is_private_teacher_note": False},
            format="json",
        )
        self.client.post(
            f"/api/v2/learn/bookings/{self.booking.id}/notes/",
            {"content": "INTERNAL: Needs extra drill on Qalqalah.", "is_private_teacher_note": True},
            format="json",
        )

        doc = PrivateDocument.objects.create(
            owner=self.teacher_user,
            division=Division.LEARN,
            category="LEARNING_MATERIAL",
            file=SimpleUploadedFile("tajweed_guide.pdf", b"%PDF-1.4 sample"),
            original_filename="tajweed_guide.pdf",
        )
        res = self.client.post(
            "/api/v2/learn/resources/",
            {"student_id": self.student.id, "booking_id": self.booking.id, "title": "Tajweed PDF", "document_id": str(doc.id)},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)

        # Student submits homework -> teacher requests revision -> student resubmits -> teacher approves
        self.client.force_authenticate(user=self.student)
        sub1 = self.client.post(
            f"/api/v2/learn/homework/{hw_id}/submit/",
            {"submission_text": "First attempt notes"},
            format="json",
        )
        self.assertEqual(sub1.status_code, 201)

        self.client.force_authenticate(user=self.teacher_user)
        rev = self.client.post(
            f"/api/v2/learn/homework/{hw_id}/review/",
            {"decision": "REVISION_REQUESTED", "teacher_feedback": "Please lengthen Madd in ayah 3."},
            format="json",
        )
        self.assertEqual(rev.status_code, 200)
        self.assertEqual(rev.data["status"], "REVISION_REQUESTED")

        self.client.force_authenticate(user=self.student)
        self.client.post(
            f"/api/v2/learn/homework/{hw_id}/submit/",
            {"submission_text": "Corrected attempt"},
            format="json",
        )
        self.client.force_authenticate(user=self.teacher_user)
        app = self.client.post(
            f"/api/v2/learn/homework/{hw_id}/review/",
            {"decision": "APPROVED", "teacher_feedback": "Excellent!"},
            format="json",
        )
        self.assertEqual(app.data["status"], "APPROVED")

        # Student workspace never exposes private teacher notes
        self.client.force_authenticate(user=self.student)
        ws = self.client.get("/api/v2/learn/student/workspace/")
        self.assertEqual(ws.status_code, 200)
        self.assertEqual(len(ws.data["goals"]), 1)
        self.assertEqual(len(ws.data["homework"]), 1)
        self.assertEqual(len(ws.data["resources"]), 1)
        self.assertEqual(len(ws.data["notes"]), 1)
        self.assertNotIn("INTERNAL:", ws.data["notes"][0]["content"])
