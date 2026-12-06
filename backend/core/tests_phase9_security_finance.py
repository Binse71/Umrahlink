from __future__ import annotations

import threading
from datetime import time, timedelta
from decimal import Decimal
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from core.finance import (
    get_provider_balances,
    record_payment_receipt_and_earning,
    release_pending_to_available,
    request_withdrawal,
)
from core.models import (
    Division,
    PrivateDocument,
    ProviderMembership,
    UserTwoFactorConfig,
)
from learn.booking_models import BookingStatus, LearnPaymentStatus, LessonBooking
from learn.bookings_service import create_lesson_booking
from learn.learning_models import LessonNote
from learn.models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile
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
from learn.payment_models import LearnDispute
from requests_div.models import (
    ProfessionalProfile,
    RequestCategory,
    RequestOrder,
    RequestService,
)

User = get_user_model()


class Phase9SecurityAndFinanceTests(APITestCase):
    def setUp(self):
        self.student_a = User.objects.create_user(
            username="p9_stud_a", email="p9_stud_a@example.com", password="Password123!", role="CUSTOMER"
        )
        self.student_b = User.objects.create_user(
            username="p9_stud_b", email="p9_stud_b@example.com", password="Password123!", role="CUSTOMER"
        )
        self.teacher_user = User.objects.create_user(
            username="p9_teach", email="p9_teach@example.com", password="Password123!", role="PROVIDER"
        )
        self.other_provider = User.objects.create_user(
            username="p9_other_prov", email="p9_other_prov@example.com", password="Password123!", role="PROVIDER"
        )
        self.staff_user = User.objects.create_user(
            username="p9_staff", email="p9_staff@example.com", password="Password123!", role="ADMIN", is_staff=True
        )
        self.learn_membership = ProviderMembership.objects.create(
            user=self.teacher_user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.req_membership = ProviderMembership.objects.create(
            user=self.teacher_user,
            division=Division.REQUESTS,
            status=ProviderMembership.Status.APPROVED,
        )
        self.teacher_profile = TeacherProfile.objects.create(
            membership=self.learn_membership,
            display_name="Ustadh Ahmad",
            headline="Tajweed & Arabic",
            bio="Qualified teacher",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
        )
        for dow in range(7):
            TeacherAvailabilityRule.objects.create(
                teacher=self.teacher_profile,
                day_of_week=dow,
                start_time=time(8, 0),
                end_time=time(20, 0),
                is_active=True,
            )
        self.cat = LearningCategory.objects.create(
            slug="p9-quran", name_en="Quran", name_ar="القرآن"
        )
        self.single_offer = LessonOffer.objects.create(
            teacher=self.teacher_profile,
            category=self.cat,
            title="Single Lesson",
            duration_minutes=60,
            price_usd=Decimal("30.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.offer = LessonOffer.objects.create(
            teacher=self.teacher_profile,
            category=self.cat,
            title="5-Lesson Package",
            duration_minutes=60,
            price_usd=Decimal("135.00"),
            is_trial=False,
            package_lessons_count=5,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.req_cat = RequestCategory.objects.create(
            slug="p9-tech", name_en="Technology", name_ar="التقنية"
        )
        self.req_provider = ProfessionalProfile.objects.create(
            membership=self.req_membership,
            provider_type=ProfessionalProfile.ProviderType.BUSINESS,
            display_name="Ahmad Digital",
            headline="Full-stack delivery",
            bio="Experienced engineer",
            country="Saudi Arabia",
            application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            is_discoverable=True,
        )
        self.req_service = RequestService.objects.create(
            provider=self.req_provider,
            category=self.req_cat,
            title="API Security Audit",
            description="Complete security audit.",
            base_price_usd=Decimal("100.00"),
            delivery_days=5,
            included_revisions=2,
        )

    def test_package_135_voluntary_75_and_teacher_caused_81_refund(self):
        pkg = PackagePurchase.objects.create(
            student=self.student_a,
            teacher=self.teacher_profile,
            offer=self.offer,
            offer_title_snapshot=self.offer.title,
            total_lessons=5,
            original_standard_unit_price_usd=Decimal("30.00"),
            original_package_price_usd=Decimal("135.00"),
            per_lesson_value_usd=Decimal("27.00"),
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
        self.assertEqual(compute_package_voluntary_cancel_refund(pkg), Decimal("75.00"))
        self.assertEqual(compute_package_teacher_termination_refund(pkg), Decimal("81.00"))

    def test_8_percent_commission_split_across_all_three_divisions(self):
        for div, ref in (
            (Division.UMRAH, "UMR-100"),
            (Division.LEARN, "LRN-100"),
            (Division.REQUESTS, "LRQ-100"),
        ):
            comm_entry, earn_entry = record_payment_receipt_and_earning(
                provider=self.teacher_user,
                division=div,
                order_reference=ref,
                service_price=Decimal("100.00"),
                currency="USD",
                idempotency_prefix=f"p9-comm-{ref}",
            )
            self.assertEqual(comm_entry.amount, Decimal("8.00"))
            self.assertEqual(earn_entry.amount, Decimal("92.00"))
            balances = get_provider_balances(self.teacher_user, div)
            self.assertEqual(balances["pending"], "92.00")
            self.assertEqual(balances["platform_commission"], "8.00")

    def test_cross_account_idor_and_private_notes_blocked(self):
        # 1. Learn booking & private note isolation
        start = (timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=2)).replace(
            hour=10, minute=0, second=0, microsecond=0
        )
        bkg = create_lesson_booking(student=self.student_a, offer=self.single_offer, start_utc=start)
        bkg.booking_status = BookingStatus.CONFIRMED
        bkg.payment_status = LearnPaymentStatus.PAID
        bkg.save()
        LessonNote.objects.create(
            booking=bkg,
            author=self.teacher_user,
            content="Good recitation",
            is_private_teacher_note=False,
        )
        LessonNote.objects.create(
            booking=bkg,
            author=self.teacher_user,
            content="SECRET_TEACHER_ONLY_NOTE",
            is_private_teacher_note=True,
        )
        client_b = APIClient()
        client_b.force_authenticate(user=self.student_b)
        self.assertIn(client_b.get(f"/api/v2/learn/bookings/{bkg.id}/").status_code, (403, 404))
        self.assertIn(client_b.get(f"/api/v2/learn/bookings/{bkg.id}/notes/").status_code, (403, 404))

        client_a = APIClient()
        client_a.force_authenticate(user=self.student_a)
        notes_resp = client_a.get(f"/api/v2/learn/bookings/{bkg.id}/notes/")
        self.assertEqual(notes_resp.status_code, 200)
        self.assertNotIn("SECRET_TEACHER_ONLY_NOTE", str(notes_resp.data))

        # 2. Requests order & milestones IDOR isolation
        order = RequestOrder.objects.create(
            customer=self.student_a,
            provider=self.req_provider,
            service=self.req_service,
            title_snapshot=self.req_service.title,
            gross_amount_usd=Decimal("100.00"),
            platform_fee_usd=Decimal("8.00"),
            provider_share_usd=Decimal("92.00"),
            order_status=RequestOrder.OrderStatus.IN_PROGRESS,
            payment_status=RequestOrder.PaymentStatus.PAID,
        )
        self.assertIn(client_b.get(f"/api/v2/requests/orders/{order.id}/").status_code, (403, 404))
        self.assertIn(client_b.get(f"/api/v2/requests/orders/{order.id}/milestones/").status_code, (403, 404))

        # 3. PrivateDocument IDOR isolation
        doc = PrivateDocument.objects.create(
            owner=self.student_a,
            category=PrivateDocument.Category.VERIFICATION,
            file=SimpleUploadedFile("id.pdf", b"%PDF-1.4 sample", content_type="application/pdf"),
            original_filename="id.pdf",
            content_type="application/pdf",
            size_bytes=15,
        )
        self.assertIn(client_b.get(f"/api/v2/documents/{doc.id}/").status_code, (403, 404))

    def test_staff_2fa_enforcement_and_dispute_settings_endpoints(self):
        staff_client = APIClient()
        staff_client.force_authenticate(user=self.staff_user)
        # Without 2FA verified, staff portal endpoints MUST return 403
        self.assertEqual(staff_client.get("/api/v2/staff/overview/").status_code, 403)
        self.assertEqual(staff_client.get("/api/v2/staff/disputes/").status_code, 403)
        self.assertEqual(staff_client.get("/api/v2/staff/settings/").status_code, 403)

        # Verify staff 2FA in DB
        UserTwoFactorConfig.objects.create(
            user=self.staff_user,
            is_enabled=True,
            secret_key="JBSWY3DPEHPK3PXP",
        )
        settings_resp = staff_client.get("/api/v2/staff/settings/")
        self.assertEqual(settings_resp.status_code, 200)
        self.assertFalse(settings_resp.data["enable_link_learn_child_bookings"])
        self.assertFalse(settings_resp.data["link_learn_live_payouts_enabled"])
        self.assertEqual(settings_resp.data["link_learn_platform_fee_rate"], "0.08")

        # Create a Learn dispute and resolve it via staff endpoint
        start = (timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=3)).replace(
            hour=12, minute=0, second=0, microsecond=0
        )
        bkg = create_lesson_booking(student=self.student_a, offer=self.single_offer, start_utc=start)
        bkg.booking_status = BookingStatus.CONFIRMED
        bkg.dispute_status = "OPEN"
        bkg.settlement_status = "HELD"
        bkg.save()
        dispute = LearnDispute.objects.create(
            booking=bkg,
            opened_by=self.student_a,
            reason="Audio outage",
        )
        q_resp = staff_client.get("/api/v2/staff/disputes/")
        self.assertEqual(q_resp.status_code, 200)
        self.assertEqual(len(q_resp.data), 1)
        r_resp = staff_client.post(
            f"/api/v2/staff/disputes/{dispute.id}/resolve/",
            {"decision": "RESOLVED_STUDENT", "note": "Verified outage"},
            format="json",
        )
        self.assertEqual(r_resp.status_code, 200)
        self.assertEqual(r_resp.data["dispute_status"], "RESOLVED_STUDENT")

    def test_requests_milestones_and_provider_quotations_endpoints(self):
        order = RequestOrder.objects.create(
            customer=self.student_a,
            provider=self.req_provider,
            service=self.req_service,
            title_snapshot=self.req_service.title,
            gross_amount_usd=Decimal("100.00"),
            platform_fee_usd=Decimal("8.00"),
            provider_share_usd=Decimal("92.00"),
            order_status=RequestOrder.OrderStatus.IN_PROGRESS,
            payment_status=RequestOrder.PaymentStatus.PAID,
        )
        prov_client = APIClient()
        prov_client.force_authenticate(user=self.teacher_user)
        m_create = prov_client.post(
            f"/api/v2/requests/orders/{order.id}/milestones/",
            {"title": "Draft Threat Model"},
            format="json",
        )
        self.assertEqual(m_create.status_code, 201)
        mid = m_create.data["id"]

        m_toggle = prov_client.post(f"/api/v2/requests/orders/{order.id}/milestones/{mid}/toggle/", {}, format="json")
        self.assertEqual(m_toggle.status_code, 200)
        self.assertTrue(m_toggle.data["is_completed"])

        cust_client = APIClient()
        cust_client.force_authenticate(user=self.student_a)
        m_list = cust_client.get(f"/api/v2/requests/orders/{order.id}/milestones/")
        self.assertEqual(m_list.status_code, 200)
        self.assertEqual(len(m_list.data), 1)

        q_list = prov_client.get("/api/v2/requests/provider/quotations/")
        self.assertEqual(q_list.status_code, 200)

    @override_settings(STRIPE_SECRET_KEY="sk_test_123", STRIPE_WEBHOOK_SECRET="whsec_test_123")
    def test_stripe_webhook_invalid_signature_and_amount_mismatch_rejected(self):
        client = APIClient()
        with patch("bookings.stripe_gateway.construct_event", side_effect=ValueError("Invalid signature")):
            resp = client.post(
                "/api/bookings/webhook/",
                data=b'{"id":"evt_bad"}',
                content_type="application/json",
                HTTP_STRIPE_SIGNATURE="bad_sig",
            )
        self.assertIn(resp.status_code, (400, 403))

        # Amount mismatch on Requests order webhook
        order = RequestOrder.objects.create(
            customer=self.student_a,
            provider=self.req_provider,
            service=self.req_service,
            title_snapshot=self.req_service.title,
            gross_amount_usd=Decimal("100.00"),
            platform_fee_usd=Decimal("8.00"),
            provider_share_usd=Decimal("92.00"),
            order_status=RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT,
            payment_status=RequestOrder.PaymentStatus.AWAITING_PAYMENT,
        )
        fake_event = {
            "id": "evt_mismatch_1",
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "id": "cs_mismatch_1",
                    "payment_intent": "pi_mismatch_1",
                    "payment_status": "paid",
                    "amount_total": 100,  # $1.00 instead of $100.00!
                    "currency": "usd",
                    "metadata": {"division": "REQUESTS", "order_id": str(order.id)},
                }
            },
        }
        with patch("bookings.stripe_gateway.construct_event", return_value=fake_event):
            resp2 = client.post(
                "/api/bookings/webhook/",
                data=b"{}",
                content_type="application/json",
                HTTP_STRIPE_SIGNATURE="valid_test_sig",
            )
        self.assertEqual(resp2.status_code, 400)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, RequestOrder.PaymentStatus.AWAITING_PAYMENT)


class Phase9ConcurrencyOverdraftTests(TransactionTestCase):
    def test_concurrent_withdrawals_cannot_overdraw_available_balance(self):
        provider = User.objects.create_user(
            username="p9_conc_prov", email="p9_conc_prov@example.com", password="Password123!", role="PROVIDER"
        )
        customer = User.objects.create_user(
            username="p9_conc_cust", email="p9_conc_cust@example.com", password="Password123!", role="CUSTOMER"
        )
        ProviderMembership.objects.create(
            user=provider, division=Division.REQUESTS, status=ProviderMembership.Status.APPROVED
        )
        record_payment_receipt_and_earning(
            provider=provider,
            division=Division.REQUESTS,
            order_reference="CONC-1",
            service_price=Decimal("100.00"),
            currency="USD",
            idempotency_prefix="p9-conc-1",
        )
        release_pending_to_available(
            provider=provider,
            division=Division.REQUESTS,
            order_reference="CONC-1",
            amount=Decimal("92.00"),
            currency="USD",
            idempotency_prefix="p9-conc-rel-1",
        )

        results = []
        errors = []

        def attempt(idx: int):
            try:
                wd = request_withdrawal(
                    provider=provider,
                    division=Division.REQUESTS,
                    amount=Decimal("60.00"),
                    currency="USD",
                    idempotency_key=f"conc-wd-{idx}",
                )
                results.append(wd.id)
            except Exception as exc:
                errors.append(str(exc))

        t1 = threading.Thread(target=attempt, args=(1,))
        t2 = threading.Thread(target=attempt, args=(2,))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        self.assertEqual(len(results), 1, f"Expected exactly 1 withdrawal to succeed, got {results} / {errors}")
        self.assertEqual(len(errors), 1)
        balances = get_provider_balances(provider, Division.REQUESTS)
        self.assertEqual(balances["available"], "32.00")
        self.assertEqual(balances["reserved"], "60.00")
