from __future__ import annotations

import threading
from datetime import date, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.test import TestCase, TransactionTestCase
from django.utils import timezone as dj_timezone
from rest_framework.test import APIClient, APITestCase

from accounts.models import CustomerProfile, ProviderProfile
from bookings.models import Booking
from core.finance import get_provider_balances, record_payment_receipt_and_earning
from core.models import Division, ProviderMembership, UserTwoFactorConfig
from learn.bookings_service import BookingValidationError, create_lesson_booking
from learn.models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile
from marketplace.models import ProviderAvailability, Service
from requests_div.models import ProfessionalProfile, RequestCategory, RequestService

User = get_user_model()


class Phase102AUnifiedAccountTests(APITestCase):
    def setUp(self):
        # Other providers across all 3 divisions so unified user can purchase from them
        self.other_umrah_user = User.objects.create_user(
            username="p102a_umr_prov", email="p102a_umr_prov@example.com", password="Password123!", role="PROVIDER"
        )
        self.other_umrah_prof = ProviderProfile.objects.create(
            user=self.other_umrah_user,
            professional_name="Makkah Verified Guide",
            city="Makkah",
            base_locations=["Makkah"],
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.umrah_svc = Service.objects.create(
            provider=self.other_umrah_prof,
            service_type="UMRAH_ASSISTANT",
            city_scope="MAKKAH",
            title="Private Umrah Assistant",
            description="Dedicated assistance in Makkah.",
            price_amount=Decimal("100.00"),
            currency="USD",
            duration_hours=3,
            is_active=True,
        )
        self.umrah_date = date.today() + timedelta(days=5)

        self.other_learn_user = User.objects.create_user(
            username="p102a_lrn_prov", email="p102a_lrn_prov@example.com", password="Password123!", role="PROVIDER"
        )
        lm = ProviderMembership.objects.create(
            user=self.other_learn_user, division=Division.LEARN, status=ProviderMembership.Status.APPROVED
        )
        self.other_teacher = TeacherProfile.objects.create(
            membership=lm, display_name="Ustadh Other", timezone="UTC", application_status="APPROVED", is_discoverable=True
        )
        for dow in range(7):
            TeacherAvailabilityRule.objects.create(
                teacher=self.other_teacher, day_of_week=dow, start_time=time(8, 0), end_time=time(20, 0), is_active=True
            )
        self.lcat = LearningCategory.objects.create(slug="p102a-quran", name_en="Quran", name_ar="القرآن")
        self.learn_offer = LessonOffer.objects.create(
            teacher=self.other_teacher,
            category=self.lcat,
            title="Tajweed 1-on-1",
            duration_minutes=60,
            price_usd=Decimal("30.00"),
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )

        self.other_req_user = User.objects.create_user(
            username="p102a_req_prov", email="p102a_req_prov@example.com", password="Password123!", role="PROVIDER"
        )
        rm = ProviderMembership.objects.create(
            user=self.other_req_user, division=Division.REQUESTS, status=ProviderMembership.Status.APPROVED
        )
        self.other_req_prof = ProfessionalProfile.objects.create(
            membership=rm,
            provider_type=ProfessionalProfile.ProviderType.INDIVIDUAL,
            display_name="Other Studio",
            application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            is_discoverable=True,
        )
        self.rcat = RequestCategory.objects.create(slug="p102a-tech", name_en="Tech", name_ar="التقنية")
        self.req_svc = RequestService.objects.create(
            provider=self.other_req_prof,
            category=self.rcat,
            title="Security Review",
            description="Code audit",
            base_price_usd=Decimal("100.00"),
            delivery_days=5,
            included_revisions=2,
        )

        self.staff = User.objects.create_user(
            username="p102a_staff", email="p102a_staff@example.com", password="Password123!", role="ADMIN", is_staff=True
        )
        UserTwoFactorConfig.objects.create(user=self.staff, is_enabled=True, secret_key="JBSWY3DPEHPK3PXP")

    def test_unified_registration_cross_division_purchases_multi_apply_and_mode_switch(self):
        client = APIClient()
        # 1. Register ONE standard account
        reg = client.post(
            "/api/auth/register/",
            {
                "username": "unified_user",
                "email": "unified_user@example.com",
                "password": "StrongPassword123!",
                "password_confirm": "StrongPassword123!",
                "first_name": "Ali",
                "last_name": "Hassan",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 201)
        token = reg.data["token"]
        self.assertEqual(reg.data["user"]["active_workspace_mode"], "CUSTOMER")
        self.assertTrue(reg.data["user"]["capabilities"]["can_buy"])

        client.credentials(HTTP_AUTHORIZATION=f"Token {token}")

        # 2. Purchase across all 3 divisions on ONE account
        umr = client.post(
            "/api/bookings/",
            {
                "service": self.umrah_svc.id,
                "service_date": str(self.umrah_date),
                "payment_method": "CARD",
                "notes": "Unified user Umrah booking",
            },
            format="json",
        )
        self.assertEqual(umr.status_code, 201)

        user_obj = User.objects.get(email="unified_user@example.com")
        start = (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=2)).replace(
            hour=10, minute=0, second=0, microsecond=0
        )
        lrn = create_lesson_booking(student=user_obj, offer=self.learn_offer, start_utc=start)
        self.assertEqual(lrn.student_id, user_obj.id)

        req_ord = client.post(
            "/api/v2/requests/orders/",
            {"service_id": self.req_svc.id, "requirements": "Audit please"},
            format="json",
        )
        self.assertEqual(req_ord.status_code, 201)

        # 3. Apply independently to all 3 divisions from the same account
        app_resp = client.post(
            "/api/v2/provider/apply/",
            {
                "divisions": ["UMRAH", "LEARN", "REQUESTS"],
                "display_name": "Ali Specialist",
                "city": "Makkah",
                "country": "Saudi Arabia",
                "bio": "Qualified guide and teacher",
            },
            format="json",
        )
        self.assertEqual(app_resp.status_code, 201)
        self.assertEqual(len(app_resp.data["applied"]), 3)
        get_apply = client.get("/api/v2/provider/apply/")
        self.assertEqual(get_apply.status_code, 200)
        self.assertEqual(get_apply.data["divisions"]["LEARN"]["status"], "PENDING")

        # 4. Staff approves ONLY LEARN without approving UMRAH or REQUESTS
        learn_m = ProviderMembership.objects.get(user=user_obj, division=Division.LEARN)
        staff_client = APIClient()
        staff_client.force_authenticate(user=self.staff)
        dec = staff_client.post(
            f"/api/v2/staff/memberships/{learn_m.id}/decide/",
            {"status": "APPROVED"},
            format="json",
        )
        self.assertEqual(dec.status_code, 200)

        # 5. Switching workspace mode persists preference without granting unapproved permissions
        sw = client.patch("/api/auth/workspace-mode/", {"active_workspace_mode": "PROVIDER"}, format="json")
        self.assertEqual(sw.status_code, 200)
        self.assertEqual(sw.data["active_workspace_mode"], "PROVIDER")
        self.assertEqual(sw.data["capabilities"]["approved_divisions"], ["LEARN"])
        # Unapproved REQUESTS remains blocked
        self.assertEqual(
            client.post("/api/v2/requests/provider/services/", {"title": "Unauthorized"}, format="json").status_code,
            403,
        )

        # 6. Approved LEARN teacher with 2FA can publish offers and connect Google Calendar
        UserTwoFactorConfig.objects.create(user=user_obj, is_enabled=True, secret_key="JBSWY3DPEHPK3PXP")
        tp = TeacherProfile.objects.get(membership=learn_m)
        tp.application_status = "APPROVED"
        tp.is_discoverable = True
        tp.save()
        offer_resp = client.post(
            "/api/v2/learn/teacher/offers/",
            {
                "category_slug": self.lcat.slug,
                "title": "Ali Arabic Class",
                "duration_minutes": 60,
                "price_usd": "35.00",
            },
            format="json",
        )
        self.assertEqual(offer_resp.status_code, 201)

        # 7. Self-booking / self-order / self-quote / self-review rejected
        with self.assertRaises(BookingValidationError):
            own_offer = LessonOffer.objects.get(pk=offer_resp.data["id"])
            TeacherAvailabilityRule.objects.create(
                teacher=tp, day_of_week=start.weekday(), start_time=time(8, 0), end_time=time(20, 0), is_active=True
            )
            create_lesson_booking(student=user_obj, offer=own_offer, start_utc=start + timedelta(days=1))

        # 8. Existing provider retains customer capabilities and historical financial records
        prov_client = APIClient()
        prov_client.force_authenticate(user=self.other_umrah_user)
        record_payment_receipt_and_earning(
            provider=self.other_umrah_user,
            division=Division.UMRAH,
            order_reference="HIST-1",
            service_price=Decimal("100.00"),
            currency="USD",
            idempotency_prefix="p102a-hist-1",
        )
        # Provider books Learn lesson as a customer
        lrn_as_cust = create_lesson_booking(
            student=self.other_umrah_user, offer=self.learn_offer, start_utc=start + timedelta(days=2)
        )
        self.assertEqual(lrn_as_cust.student_id, self.other_umrah_user.id)
        self.assertEqual(get_provider_balances(self.other_umrah_user, Division.UMRAH)["pending"], "92.00")

        # 9. Suspended provider membership blocked from new bookings/orders
        learn_m.status = ProviderMembership.Status.SUSPENDED
        learn_m.save(update_fields=["status"])
        with self.assertRaises(BookingValidationError):
            other_cust = User.objects.create_user(username="p102a_c2", email="p102a_c2@example.com", password="Password123!")
            create_lesson_booking(student=other_cust, offer=own_offer, start_utc=start + timedelta(days=3))


class Phase102AConcurrencyTests(TransactionTestCase):
    def test_concurrent_unified_provider_application_idempotent(self):
        user = User.objects.create_user(
            username="p102a_conc", email="p102a_conc@example.com", password="Password123!", role="CUSTOMER"
        )
        CustomerProfile.objects.create(user=user)
        results = []

        def apply_now():
            c = APIClient()
            c.force_authenticate(user=user)
            r = c.post(
                "/api/v2/provider/apply/",
                {"divisions": ["LEARN"], "display_name": "Concurrent Teacher"},
                format="json",
            )
            results.append(r.status_code)

        t1 = threading.Thread(target=apply_now)
        t2 = threading.Thread(target=apply_now)
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        self.assertEqual(ProviderMembership.objects.filter(user=user, division=Division.LEARN).count(), 1)


class Phase102BUnifiedRedesignSecurityTests(TestCase):
    def test_direct_onboarding_finances_settings_payout_and_self_booking_guards(self):
        # Standard customer user with no provider profile yet
        std = User.objects.create_user(
            username="p102b_std",
            email="p102b_std@example.com",
            password="Password123!",
            role="CUSTOMER",
            first_name="Amina",
            last_name="Khan",
        )
        CustomerProfile.objects.create(user=std)
        c = APIClient()
        c.force_authenticate(user=std)

        # 1. Pure customer still gets 403 on payout profile before any provider membership
        self.assertEqual(c.get("/api/payouts/profile/").status_code, 403)

        # 2. Direct Link Learn onboarding works for standard customer without legacy PROVIDER role
        onb = c.get("/api/v2/learn/teacher/onboarding/")
        self.assertEqual(onb.status_code, 200)
        self.assertEqual(onb.data["membership_status"], ProviderMembership.Status.DRAFT)

        # 3. Direct Link Requests onboarding works for standard customer
        req_prof = c.get("/api/v2/requests/provider/profile/")
        self.assertEqual(req_prof.status_code, 200)

        # 4. Now user has provider memberships -> can configure payout profile without Umrah ProviderProfile
        pp_patch = c.patch(
            "/api/payouts/profile/",
            {
                "method": "SAUDI_BANK",
                "bank_account_name": "Amina Khan",
                "bank_name": "Al Rajhi",
                "saudi_iban": "SA0380000000608010167519",
            },
            format="json",
        )
        self.assertEqual(pp_patch.status_code, 200)

        # 5. Unified account settings GET/PATCH
        s_get = c.get("/api/v2/account/settings/")
        self.assertEqual(s_get.status_code, 200)
        self.assertEqual(s_get.data["personal"]["email"], "p102b_std@example.com")
        s_patch = c.patch(
            "/api/v2/account/settings/",
            {"personal": {"first_name": "Aminah"}, "customer_profile": {"city": "Jeddah"}},
            format="json",
        )
        self.assertEqual(s_patch.status_code, 200)
        self.assertEqual(s_patch.data["personal"]["first_name"], "Aminah")
        self.assertEqual(s_patch.data["customer_profile"]["city"], "Jeddah")

        # 6. Unified customer-overview, provider-overview & finances endpoints work
        cust_ov = c.get("/api/v2/account/customer-overview/")
        self.assertEqual(cust_ov.status_code, 200)
        self.assertIn("counts", cust_ov.data)
        prov_ov = c.get("/api/v2/account/provider-overview/")
        self.assertEqual(prov_ov.status_code, 200)
        self.assertIn("division_details", prov_ov.data)
        fin = c.get("/api/v2/account/finances/?division=ALL")
        self.assertEqual(fin.status_code, 200)
        self.assertIn("summary", fin.data)
        self.assertIn("earnings_by_division", fin.data)
        self.assertTrue(fin.data["payout_configured"])

        # 7. Umrah self-booking is blocked via API even for unified account
        umrah_prof = ProviderProfile.objects.create(
            user=std,
            professional_name="Aminah Umrah",
            city="Makkah",
            base_locations=["Makkah"],
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        ProviderMembership.objects.create(user=std, division=Division.UMRAH, status=ProviderMembership.Status.APPROVED)
        svc = Service.objects.create(
            provider=umrah_prof,
            service_type=Service.ServiceType.UMRAH_BADAL,
            city_scope=Service.CityScope.MAKKAH,
            title="Umrah Badal",
            description="Self-booking guard test",
            price_amount=Decimal("200.00"),
            currency="USD",
            duration_hours=6,
            is_active=True,
        )
        self_book = c.post("/api/bookings/", {"service": svc.id}, format="json")
        self.assertEqual(self_book.status_code, 400)
