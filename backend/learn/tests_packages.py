import threading
import unittest
from datetime import time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import connection, connections
from django.test import TransactionTestCase
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from core.models import Division, ProviderMembership, UserTwoFactorConfig

from .booking_models import BookingStatus
from .bookings_service import (
    BookingConflictError,
    cancel_lesson_booking,
    confirm_lesson_completion,
    teacher_respond_booking,
)
from .models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile
from .packages_service import (
    book_lesson_with_package,
    cancel_package_and_refund,
    compute_package_teacher_termination_refund,
    compute_package_voluntary_cancel_refund,
    create_package_purchase,
    get_package_balances,
)

User = get_user_model()


def _future_slot(days_ahead: int, hour: int = 12):
    now = dj_timezone.now().astimezone(ZoneInfo("UTC"))
    return (now + timedelta(days=days_ahead)).replace(hour=hour, minute=0, second=0, microsecond=0)


class Phase532PackageEngineTests(APITestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="fiqh-basics",
            name_en="Fiqh Basics",
            name_ar="أساسيات الفقه",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="pkg_teacher",
            email="pkgteacher@example.com",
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
            display_name="Shaykh Omar",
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

        # 3-lesson package for $100.00 (standard single lesson = $40.00)
        # Remainder check: $100 / 3 = $33.33, $33.33, $33.34
        self.package_offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.category,
            title="3-Lesson Fiqh Bundle",
            duration_minutes=60,
            price_usd=Decimal("100.00"),
            regular_unit_price_usd=Decimal("40.00"),
            is_trial=False,
            package_lessons_count=3,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.student = User.objects.create_user(
            username="pkg_student",
            email="pkgstudent@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )

    def test_package_no_expiry_deterministic_split_and_ledger_lifecycle(self):
        pkg = create_package_purchase(
            student=self.student,
            offer=self.package_offer,
            activate_immediately=True,
        )
        self.assertFalse(hasattr(pkg, "expires_at"))
        self.assertEqual(pkg.per_lesson_value_usd, Decimal("33.33"))
        self.assertEqual(pkg.final_lesson_adjustment_usd, Decimal("0.01"))
        self.assertEqual(
            get_package_balances(pkg),
            {"purchased": 3, "available": 3, "reserved": 0, "redeemed": 0, "refunded": 0},
        )

        # Book lesson 1 -> teacher declines -> credit restored
        s1 = _future_slot(3, 10)
        b1 = book_lesson_with_package(package=pkg, student=self.student, start_utc=s1)
        self.assertEqual(b1.gross_amount_usd, Decimal("33.33"))
        self.assertEqual(
            get_package_balances(pkg),
            {"purchased": 3, "available": 2, "reserved": 1, "redeemed": 0, "refunded": 0},
        )
        teacher_respond_booking(booking=b1, teacher_user=self.teacher_user, accept=False)
        self.assertEqual(
            get_package_balances(pkg),
            {"purchased": 3, "available": 3, "reserved": 0, "redeemed": 0, "refunded": 0},
        )

        # Book lesson 1 again -> teacher accepts (CONFIRMED immediately) -> complete -> redeemed
        b1_retry = book_lesson_with_package(package=pkg, student=self.student, start_utc=s1)
        b1_retry = teacher_respond_booking(booking=b1_retry, teacher_user=self.teacher_user, accept=True)
        self.assertEqual(b1_retry.booking_status, BookingStatus.CONFIRMED)
        confirm_lesson_completion(booking=b1_retry, teacher_user=self.teacher_user, now=b1_retry.end_utc + timedelta(minutes=5))
        self.assertEqual(
            get_package_balances(pkg),
            {"purchased": 3, "available": 2, "reserved": 0, "redeemed": 1, "refunded": 0},
        )

        # Book lesson 2 -> student cancels >=24h -> restored
        b2 = book_lesson_with_package(package=pkg, student=self.student, start_utc=_future_slot(4, 10))
        b2 = teacher_respond_booking(booking=b2, teacher_user=self.teacher_user, accept=True)
        cancel_lesson_booking(booking=b2, actor=self.student, now=b2.start_utc - timedelta(hours=30))
        self.assertEqual(
            get_package_balances(pkg),
            {"purchased": 3, "available": 2, "reserved": 0, "redeemed": 1, "refunded": 0},
        )

    def test_voluntary_vs_teacher_termination_refund_math(self):
        pkg = create_package_purchase(
            student=self.student,
            offer=self.package_offer,
            activate_immediately=True,
        )
        # Complete 1 lesson (standard unit = $40, package = $100)
        b1 = book_lesson_with_package(package=pkg, student=self.student, start_utc=_future_slot(3, 12))
        b1 = teacher_respond_booking(booking=b1, teacher_user=self.teacher_user, accept=True)
        confirm_lesson_completion(booking=b1, teacher_user=self.teacher_user, now=b1.end_utc + timedelta(minutes=5))

        # Voluntary: max(0, 100 - 1*40 - 0) = $60.00
        self.assertEqual(compute_package_voluntary_cancel_refund(pkg), Decimal("60.00"))
        # Teacher termination: 2 * (100/3) = $66.67
        self.assertEqual(compute_package_teacher_termination_refund(pkg), Decimal("66.67"))

        updated, refund = cancel_package_and_refund(
            package=pkg, actor=self.student, termination_type="VOLUNTARY"
        )
        self.assertEqual(refund, Decimal("60.00"))
        self.assertEqual(
            get_package_balances(updated),
            {"purchased": 3, "available": 0, "reserved": 0, "redeemed": 1, "refunded": 2},
        )


@unittest.skipUnless(connection.vendor == "postgresql", "PostgreSQL package concurrency test requires PostgreSQL")
class PostgresPackageConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.category = LearningCategory.objects.create(
            slug="pg-pkg-cat",
            name_en="Arabic",
            name_ar="عربي",
            sort_order=1,
            is_active=True,
        )
        self.teacher_user = User.objects.create_user(
            username="pg_pkg_t",
            email="pgpkgt@example.com",
            password="StrongPassword123!",
            role="PROVIDER",
            is_active=True,
        )
        m = ProviderMembership.objects.create(
            user=self.teacher_user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.teacher = TeacherProfile.objects.create(
            membership=m,
            display_name="PG Pkg Teacher",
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
            title="2-Lesson Bundle",
            duration_minutes=60,
            price_usd=Decimal("80.00"),
            regular_unit_price_usd=Decimal("45.00"),
            is_trial=False,
            package_lessons_count=2,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.student = User.objects.create_user(
            username="pg_pkg_s",
            email="pgpkgs@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        self.pkg = create_package_purchase(
            student=self.student,
            offer=self.offer,
            activate_immediately=True,
        )
        # Consume 1 credit so only 1 credit remains
        book_lesson_with_package(package=self.pkg, student=self.student, start_utc=_future_slot(2, 10))

    def test_concurrent_last_credit_booking_prevents_overdraft(self):
        barrier = threading.Barrier(2)
        results = []
        lock = threading.Lock()

        def worker(hour):
            barrier.wait()
            try:
                b = book_lesson_with_package(
                    package=self.pkg,
                    student=self.student,
                    start_utc=_future_slot(4, hour),
                )
                with lock:
                    results.append(("ok", b.id))
            except BookingConflictError as exc:
                with lock:
                    results.append(("conflict", str(exc)))
            finally:
                connections.close_all()

        t1 = threading.Thread(target=worker, args=(10,))
        t2 = threading.Thread(target=worker, args=(14,))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        self.assertEqual(sorted(r[0] for r in results), ["conflict", "ok"])
        self.assertEqual(
            get_package_balances(self.pkg),
            {"purchased": 2, "available": 0, "reserved": 2, "redeemed": 0, "refunded": 0},
        )
