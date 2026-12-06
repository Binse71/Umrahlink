from __future__ import annotations

from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from rest_framework.test import APIClient, APITestCase

from core.finance import (
    record_payment_receipt_and_earning,
    release_pending_to_available,
    request_withdrawal,
)
from core.models import Division, ProviderMembership
from learn.models import LearningCategory, LessonOffer, TeacherProfile
from learn.package_models import (
    PackageEntitlementLedger,
    PackageLedgerEntryType,
    PackagePurchase,
    PackageStatus,
)
from learn.packages_service import (
    compute_package_teacher_termination_refund,
    compute_package_voluntary_cancel_refund,
)
from requests_div.models import (
    ProfessionalProfile,
    RequestCategory,
    RequestOrder,
    RequestService,
)

User = get_user_model()


class Phase9FinalAcceptanceTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            username="p9fa_cust", email="p9fa_cust@example.com", password="Password123!", role="CUSTOMER"
        )
        self.provider = User.objects.create_user(
            username="p9fa_prov", email="p9fa_prov@example.com", password="Password123!", role="PROVIDER"
        )
        self.learn_m = ProviderMembership.objects.create(
            user=self.provider, division=Division.LEARN, status=ProviderMembership.Status.APPROVED
        )
        self.req_m = ProviderMembership.objects.create(
            user=self.provider, division=Division.REQUESTS, status=ProviderMembership.Status.APPROVED
        )
        self.teacher = TeacherProfile.objects.create(
            membership=self.learn_m,
            display_name="Ustadh Acceptance",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
        )
        self.lcat = LearningCategory.objects.create(slug="p9fa-cat", name_en="Quran", name_ar="القرآن")
        self.offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.lcat,
            title="5-Lesson $80 Package",
            duration_minutes=60,
            price_usd=Decimal("80.00"),
            is_trial=False,
            package_lessons_count=5,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.rcat = RequestCategory.objects.create(slug="p9fa-req", name_en="Tech", name_ar="التقنية")
        self.prof = ProfessionalProfile.objects.create(
            membership=self.req_m,
            provider_type=ProfessionalProfile.ProviderType.INDIVIDUAL,
            display_name="Acceptance Dev",
            application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            is_discoverable=True,
        )
        self.rsvc = RequestService.objects.create(
            provider=self.prof,
            category=self.rcat,
            title="Acceptance Service",
            description="Service desc",
            base_price_usd=Decimal("100.00"),
            delivery_days=5,
            included_revisions=2,
        )

    def test_ac15_package_80_voluntary_40_and_teacher_caused_48_refund(self):
        pkg = PackagePurchase.objects.create(
            student=self.customer,
            teacher=self.teacher,
            offer=self.offer,
            offer_title_snapshot=self.offer.title,
            total_lessons=5,
            original_standard_unit_price_usd=Decimal("20.00"),
            original_package_price_usd=Decimal("80.00"),
            per_lesson_value_usd=Decimal("16.00"),
            status=PackageStatus.ACTIVE,
        )
        PackageEntitlementLedger.objects.create(
            package=pkg,
            entry_type=PackageLedgerEntryType.PURCHASED,
            delta_available=3,
            delta_reserved=0,
            delta_redeemed=2,
            note="5 purchased, 2 completed",
        )
        self.assertEqual(compute_package_voluntary_cancel_refund(pkg), Decimal("40.00"))
        self.assertEqual(compute_package_teacher_termination_refund(pkg), Decimal("48.00"))

    def test_ac28_withdrawal_minimum_25_enforced(self):
        record_payment_receipt_and_earning(
            provider=self.provider,
            division=Division.REQUESTS,
            order_reference="MIN-25",
            service_price=Decimal("100.00"),
            currency="USD",
            idempotency_prefix="p9fa-min25",
        )
        release_pending_to_available(
            provider=self.provider,
            division=Division.REQUESTS,
            order_reference="MIN-25",
            amount=Decimal("92.00"),
            currency="USD",
            idempotency_prefix="p9fa-min25-rel",
        )
        with self.assertRaises(ValidationError):
            request_withdrawal(
                provider=self.provider,
                division=Division.REQUESTS,
                amount=Decimal("24.99"),
                currency="USD",
                idempotency_key="p9fa-wd-2499",
            )
        wd = request_withdrawal(
            provider=self.provider,
            division=Division.REQUESTS,
            amount=Decimal("25.00"),
            currency="USD",
            idempotency_key="p9fa-wd-2500",
        )
        self.assertEqual(wd.amount, Decimal("25.00"))

    def test_ac30_uncompleted_order_review_blocked(self):
        order = RequestOrder.objects.create(
            customer=self.customer,
            provider=self.prof,
            service=self.rsvc,
            title_snapshot=self.rsvc.title,
            gross_amount_usd=Decimal("100.00"),
            platform_fee_usd=Decimal("8.00"),
            provider_share_usd=Decimal("92.00"),
            order_status=RequestOrder.OrderStatus.IN_PROGRESS,
            payment_status=RequestOrder.PaymentStatus.PAID,
        )
        client = APIClient()
        client.force_authenticate(user=self.customer)
        resp = client.post(
            f"/api/v2/requests/orders/{order.id}/review/",
            {"rating": 5, "comment": "Too early"},
            format="json",
        )
        self.assertIn(resp.status_code, (400, 409))

    def test_ac35_policy_gates_remain_safely_disabled(self):
        self.assertFalse(getattr(settings, "ENABLE_LINK_LEARN_CHILD_BOOKINGS", False))
        self.assertFalse(getattr(settings, "LINK_LEARN_LIVE_PAYOUTS_ENABLED", False))
        self.assertFalse(getattr(settings, "LINK_LEARN_ENABLE_MODEL_B", False))
