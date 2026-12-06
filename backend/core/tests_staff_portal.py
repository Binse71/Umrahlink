from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from core.models import (
    Division,
    LedgerEntry,
    ProviderMembership,
    SecurityAuditEvent,
    UserTwoFactorConfig,
    WithdrawalRequest,
)
from requests_div.models import ProfessionalProfile

User = get_user_model()


class Phase7PrivateStaffPortalTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            username="p7_cust", email="p7cust@example.com", password="StrongPassword123!", role="CUSTOMER", is_active=True
        )
        self.provider = User.objects.create_user(
            username="p7_prov", email="p7prov@example.com", password="StrongPassword123!", role="PROVIDER", is_active=True
        )
        self.staff_no_2fa = User.objects.create_user(
            username="p7_staff_no2fa",
            email="p7staff1@example.com",
            password="StrongPassword123!",
            role="ADMIN",
            is_staff=True,
            is_active=True,
        )
        self.staff_2fa = User.objects.create_user(
            username="p7_staff_2fa",
            email="p7staff2@example.com",
            password="StrongPassword123!",
            role="ADMIN",
            is_staff=True,
            is_active=True,
        )
        UserTwoFactorConfig.objects.create(
            user=self.staff_2fa, is_enabled=True, is_mandatory=True, secret_key="JBSWY3DPEHPK3PXP"
        )
        self.membership = ProviderMembership.objects.create(
            user=self.provider, division=Division.REQUESTS, status=ProviderMembership.Status.PENDING
        )
        self.prof = ProfessionalProfile.objects.create(
            membership=self.membership, display_name="Pending Pro", application_status=ProfessionalProfile.ApplicationStatus.SUBMITTED
        )
        LedgerEntry.objects.create(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="LRN-SEED-1",
            entry_type=LedgerEntry.EntryType.SETTLEMENT_RELEASE,
            balance_bucket=LedgerEntry.BalanceBucket.AVAILABLE,
            amount=Decimal("50.00"),
            currency="USD",
            idempotency_key="p7-seed-avail-1",
        )
        self.wr = WithdrawalRequest.objects.create(
            provider=self.provider, division=Division.LEARN, amount=Decimal("30.00"), currency="USD"
        )

    def test_staff_portal_requires_staff_and_verified_2fa(self):
        for user in (self.customer, self.provider, self.staff_no_2fa):
            self.client.force_authenticate(user=user)
            resp = self.client.get("/api/v2/staff/overview/")
            self.assertEqual(resp.status_code, 403)

        self.client.force_authenticate(user=self.staff_2fa)
        ok = self.client.get("/api/v2/staff/overview/")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["memberships_pending"], 1)
        self.assertEqual(ok.data["withdrawals_pending"], 1)

    def test_staff_can_approve_membership_and_withdrawal_with_audit(self):
        self.client.force_authenticate(user=self.staff_2fa)
        m_resp = self.client.post(
            f"/api/v2/staff/memberships/{self.membership.id}/decide/",
            {"status": "APPROVED"},
            format="json",
        )
        self.assertEqual(m_resp.status_code, 200)
        self.prof.refresh_from_db()
        self.assertEqual(self.prof.application_status, ProfessionalProfile.ApplicationStatus.APPROVED)
        self.assertTrue(self.prof.is_discoverable)

        w_resp = self.client.post(
            f"/api/v2/staff/withdrawals/{self.wr.id}/decide/",
            {"action": "APPROVE", "note": "Verified bank"},
            format="json",
        )
        self.assertEqual(w_resp.status_code, 200)
        self.wr.refresh_from_db()
        self.assertEqual(self.wr.status, WithdrawalRequest.Status.APPROVED)
        self.assertTrue(SecurityAuditEvent.objects.filter(actor=self.staff_2fa).count() >= 2)
