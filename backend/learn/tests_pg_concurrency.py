import threading
import unittest
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import IntegrityError, close_old_connections, connection, connections
from django.test import TransactionTestCase
from django.utils import timezone as dj_timezone

from core.models import Division, ProviderMembership

from .booking_models import BookingStatus, FreeTrialEligibility, LessonBooking
from .bookings_service import BookingConflictError, create_lesson_booking
from .models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile

User = get_user_model()


@unittest.skipUnless(connection.vendor == "postgresql", "PostgreSQL GiST concurrency tests require PostgreSQL")
class PostgresBookingConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="arabic-lang",
            name_en="Arabic Language",
            name_ar="اللغة العربية",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="pg_teacher_1",
            email="pgteacher1@example.com",
            password="StrongPassword123!",
            role="PROVIDER",
            is_active=True,
        )
        m1 = ProviderMembership.objects.create(
            user=self.teacher_user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.teacher1 = TeacherProfile.objects.create(
            membership=m1,
            display_name="PG Teacher 1",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
        )
        self.teacher_user2 = User.objects.create_user(
            username="pg_teacher_2",
            email="pgteacher2@example.com",
            password="StrongPassword123!",
            role="PROVIDER",
            is_active=True,
        )
        m2 = ProviderMembership.objects.create(
            user=self.teacher_user2,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.teacher2 = TeacherProfile.objects.create(
            membership=m2,
            display_name="PG Teacher 2",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
        )
        for t in (self.teacher1, self.teacher2):
            for dow in range(7):
                TeacherAvailabilityRule.objects.create(
                    teacher=t,
                    day_of_week=dow,
                    start_time=time(8, 0),
                    end_time=time(20, 0),
                    is_active=True,
                )

        self.offer1 = LessonOffer.objects.create(
            teacher=self.teacher1,
            category=self.category,
            title="Arabic 1-on-1",
            duration_minutes=60,
            price_usd=Decimal("40.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.offer2 = LessonOffer.objects.create(
            teacher=self.teacher2,
            category=self.category,
            title="Arabic Conversation",
            duration_minutes=60,
            price_usd=Decimal("40.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.trial_offer1 = LessonOffer.objects.create(
            teacher=self.teacher1,
            category=self.category,
            title="Free Trial",
            duration_minutes=30,
            price_usd=Decimal("0.00"),
            is_trial=True,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )

        self.student1 = User.objects.create_user(
            username="pg_student_1",
            email="pgstudent1@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        self.student2 = User.objects.create_user(
            username="pg_student_2",
            email="pgstudent2@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        self.slot_start = (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=5)).replace(
            hour=14, minute=0, second=0, microsecond=0
        )

    def test_db_level_gist_exclusion_prevents_direct_overlap(self):
        LessonBooking.objects.create(
            student=self.student1,
            teacher=self.teacher1,
            offer=self.offer1,
            category=self.category,
            booking_status=BookingStatus.REQUESTED,
            start_utc=self.slot_start,
            end_utc=self.slot_start + timedelta(minutes=60),
            duration_minutes=60,
        )
        with self.assertRaises(IntegrityError):
            LessonBooking.objects.create(
                student=self.student2,
                teacher=self.teacher1,
                offer=self.offer1,
                category=self.category,
                booking_status=BookingStatus.CONFIRMED,
                start_utc=self.slot_start + timedelta(minutes=30),
                end_utc=self.slot_start + timedelta(minutes=90),
                duration_minutes=60,
            )

    def test_concurrent_students_same_teacher_slot_race(self):
        barrier = threading.Barrier(2)
        results = []
        lock = threading.Lock()

        def worker(student):
            close_old_connections()
            barrier.wait()
            try:
                b = create_lesson_booking(student=student, offer=self.offer1, start_utc=self.slot_start)
                with lock:
                    results.append(("ok", b.id))
            except BookingConflictError as exc:
                with lock:
                    results.append(("conflict", str(exc)))
            finally:
                connections.close_all()

        t1 = threading.Thread(target=worker, args=(self.student1,))
        t2 = threading.Thread(target=worker, args=(self.student2,))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        outcomes = sorted(r[0] for r in results)
        self.assertEqual(outcomes, ["conflict", "ok"])
        self.assertEqual(LessonBooking.objects.filter(teacher=self.teacher1, start_utc=self.slot_start).count(), 1)

    def test_concurrent_same_student_double_booking_race(self):
        barrier = threading.Barrier(2)
        results = []
        lock = threading.Lock()

        def worker(offer):
            close_old_connections()
            barrier.wait()
            try:
                b = create_lesson_booking(student=self.student1, offer=offer, start_utc=self.slot_start)
                with lock:
                    results.append(("ok", b.id))
            except BookingConflictError as exc:
                with lock:
                    results.append(("conflict", str(exc)))
            finally:
                connections.close_all()

        t1 = threading.Thread(target=worker, args=(self.offer1,))
        t2 = threading.Thread(target=worker, args=(self.offer2,))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        outcomes = sorted(r[0] for r in results)
        self.assertEqual(outcomes, ["conflict", "ok"])
        self.assertEqual(LessonBooking.objects.filter(student=self.student1, start_utc=self.slot_start).count(), 1)

    def test_concurrent_free_trial_race_enforces_once_per_relationship(self):
        barrier = threading.Barrier(2)
        results = []
        lock = threading.Lock()

        def worker(offset_hours):
            close_old_connections()
            barrier.wait()
            try:
                b = create_lesson_booking(
                    student=self.student1,
                    offer=self.trial_offer1,
                    start_utc=self.slot_start + timedelta(hours=offset_hours),
                )
                with lock:
                    results.append(("ok", b.id))
            except BookingConflictError as exc:
                with lock:
                    results.append(("conflict", str(exc)))
            finally:
                connections.close_all()

        t1 = threading.Thread(target=worker, args=(0,))
        t2 = threading.Thread(target=worker, args=(2,))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        outcomes = sorted(r[0] for r in results)
        self.assertEqual(outcomes, ["conflict", "ok"])
        self.assertEqual(
            FreeTrialEligibility.objects.filter(student=self.student1, teacher=self.teacher1).count(),
            1,
        )
