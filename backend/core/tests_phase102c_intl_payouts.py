from __future__ import annotations

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import CustomerProfile
from core.models import Division, ProviderMembership
from learn.models import TeacherProfile
from payouts.eligibility import validate_saudi_iban_checksum

User = get_user_model()


class Phase102CInternationalAndPayoutTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="p102c_user",
            email="p102c_user@example.com",
            password="Password123!",
            role="CUSTOMER",
            first_name="Fatima",
            last_name="Omar",
        )
        CustomerProfile.objects.create(user=self.user)
        ProviderMembership.objects.create(
            user=self.user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_payout_eligibility_matrix_and_enforcement(self):
        # 1. Kenya eligibility includes MPESA (+254) and USDT
        ke = self.client.get("/api/payouts/eligibility/?country=KE")
        self.assertEqual(ke.status_code, 200)
        self.assertTrue(ke.data["has_available_methods"])
        ke_methods = {m["method"]: m for m in ke.data["methods"]}
        self.assertTrue(ke_methods["MPESA"]["available"])

        # 2. Tanzania M-Pesa (+255) is explicitly marked unavailable
        tz = self.client.get("/api/payouts/eligibility/?country=TZ")
        self.assertEqual(tz.status_code, 200)
        self.assertFalse(tz.data["has_available_methods"])

        # 3. US has INTL_BANK (routing_number) + USDT; unconfigured country (e.g. JP) has no available methods
        us = self.client.get("/api/payouts/eligibility/?country=US")
        self.assertEqual(us.status_code, 200)
        self.assertTrue(us.data["has_available_methods"])
        jp = self.client.get("/api/payouts/eligibility/?country=JP")
        self.assertEqual(jp.status_code, 200)
        self.assertFalse(jp.data["has_available_methods"])

        # 4. Reject invalid country-method combination (KE + SAUDI_BANK)
        bad_combo = self.client.patch(
            "/api/payouts/profile/",
            {
                "payout_country": "KE",
                "method": "SAUDI_BANK",
                "bank_account_name": "Fatima Omar",
                "bank_name": "Al Rajhi",
                "saudi_iban": "SA0380000000608010167519",
            },
            format="json",
        )
        self.assertEqual(bad_combo.status_code, 400)

        # 5. Reject Tanzanian +255 phone on Kenyan M-Pesa
        bad_mpesa = self.client.patch(
            "/api/payouts/profile/",
            {
                "payout_country": "KE",
                "method": "MPESA",
                "mpesa_full_name": "Fatima Omar",
                "mpesa_phone": "+255712345678",
            },
            format="json",
        )
        self.assertEqual(bad_mpesa.status_code, 400)

        # 6. Save valid Kenyan M-Pesa (+254) and verify masked output
        good_mpesa = self.client.patch(
            "/api/payouts/profile/",
            {
                "payout_country": "KE",
                "method": "MPESA",
                "mpesa_full_name": "Fatima Omar",
                "mpesa_phone": "+254712345678",
            },
            format="json",
        )
        self.assertEqual(good_mpesa.status_code, 200)
        self.assertEqual(good_mpesa.data["payout_country"], "KE")
        self.assertTrue(good_mpesa.data["mpesa_phone_masked"].startswith("+254"))
        self.assertIn("*", good_mpesa.data["mpesa_phone_masked"])

        # 7. Reject invalid Saudi IBAN checksum, then accept valid Saudi IBAN checksum
        self.assertTrue(validate_saudi_iban_checksum("SA0380000000608010167519"))
        self.assertFalse(validate_saudi_iban_checksum("SA9980000000608010167519"))
        bad_iban = self.client.patch(
            "/api/payouts/profile/",
            {
                "payout_country": "SA",
                "method": "SAUDI_BANK",
                "bank_account_name": "Fatima Omar",
                "bank_name": "Al Rajhi",
                "saudi_iban": "SA9980000000608010167519",
            },
            format="json",
        )
        self.assertEqual(bad_iban.status_code, 400)

        good_iban = self.client.patch(
            "/api/payouts/profile/",
            {
                "payout_country": "SA",
                "method": "SAUDI_BANK",
                "bank_account_name": "Fatima Omar",
                "bank_name": "Al Rajhi",
                "saudi_iban": "SA0380000000608010167519",
            },
            format="json",
        )
        self.assertEqual(good_iban.status_code, 200)
        self.assertIn("*", good_iban.data["saudi_iban_masked"])

    def test_international_onboarding_validation_and_country_filtering(self):
        # 1. Invalid E.164 phone rejected
        bad_phone = self.client.patch(
            "/api/v2/learn/teacher/onboarding/",
            {"phone_contact": "0712345678"},
            format="json",
        )
        self.assertEqual(bad_phone.status_code, 400)

        # 2. Invalid IANA timezone rejected
        bad_tz = self.client.patch(
            "/api/v2/learn/teacher/onboarding/",
            {"timezone": "Mars/Olympus"},
            format="json",
        )
        self.assertEqual(bad_tz.status_code, 400)

        # 3. Contact-info abuse in specialisations rejected
        bad_spec = self.client.patch(
            "/api/v2/learn/teacher/onboarding/",
            {"specialisations": ["Tajweed", "contact me at test@example.com"]},
            format="json",
        )
        self.assertEqual(bad_spec.status_code, 400)

        # 4. Valid international fields + duplicate normalisation
        good = self.client.patch(
            "/api/v2/learn/teacher/onboarding/",
            {
                "country": "KE",
                "timezone": "Africa/Nairobi",
                "phone_contact": "+254 712 345 678",
                "spoken_languages": ["Arabic", "arabic", "Swahili", "Somali"],
                "specialisations": ["Tajweed", "tajweed", "Hifdh"],
            },
            format="json",
        )
        self.assertEqual(good.status_code, 200)
        self.assertEqual(good.data["phone_contact"], "+254712345678")
        self.assertEqual(good.data["spoken_languages"], ["Arabic", "Swahili", "Somali"])
        self.assertEqual(good.data["specialisations"], ["Tajweed", "Hifdh"])

        # 5. Country filter matches both ISO code ("KE") and country name ("Kenya")
        tp = TeacherProfile.objects.get(membership__user=self.user)
        tp.application_status = TeacherProfile.ApplicationStatus.APPROVED
        tp.is_discoverable = True
        tp.save(update_fields=["application_status", "is_discoverable"])

        by_code = self.client.get("/api/v2/learn/teachers/?country=KE")
        self.assertEqual(by_code.status_code, 200)
        self.assertEqual(len(by_code.data["results"]), 1)

        by_name = self.client.get("/api/v2/learn/teachers/?country=Kenya")
        self.assertEqual(by_name.status_code, 200)
        self.assertEqual(len(by_name.data["results"]), 1)
