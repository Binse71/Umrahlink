from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import ProviderProfile
from bookings.models import Booking
from disputes.models import Dispute
from marketplace.models import Service
from payouts.models import PayoutLedger
from payouts.services import sync_payout_ledger_for_booking


class PayoutAuthorizationTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.customer = User.objects.create_user(
            username="pay_cust", email="pay_cust@example.com", password="Password123!", role=User.Role.CUSTOMER
        )
        self.provider_user = User.objects.create_user(
            username="pay_prov", email="pay_prov@example.com", password="Password123!", role=User.Role.PROVIDER
        )
        self.other_provider_user = User.objects.create_user(
            username="pay_prov2", email="pay_prov2@example.com", password="Password123!", role=User.Role.PROVIDER
        )
        self.admin = User.objects.create_user(
            username="pay_admin", email="pay_admin@example.com", password="Password123!", role=User.Role.ADMIN, is_staff=True
        )
        self.provider = ProviderProfile.objects.create(
            user=self.provider_user,
            professional_name="Payout Provider",
            city="Makkah",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.other_provider = ProviderProfile.objects.create(
            user=self.other_provider_user,
            professional_name="Other Provider",
            city="Makkah",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_ASSISTANT,
            title="Payout Service",
            description="Test",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("100.00"),
            currency="USD",
        )
        now = timezone.now()
        self.booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            status=Booking.Status.COMPLETED,
            escrow_status=Booking.EscrowStatus.RELEASED,
            provider_completed_confirmed_at=now,
            customer_completed_confirmed_at=now,
        )
        self.ledger = sync_payout_ledger_for_booking(booking=self.booking)

    def test_customer_cannot_access_payout_profile_or_ledger(self):
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(self.client.get("/api/payouts/profile/").status_code, 403)
        res = self.client.get("/api/payouts/ledger/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 0)

    def test_provider_cannot_view_other_provider_ledger_or_approve_payout(self):
        self.client.force_authenticate(user=self.other_provider_user)
        self.assertEqual(self.client.get(f"/api/payouts/ledger/{self.ledger.id}/").status_code, 404)

        self.client.force_authenticate(user=self.provider_user)
        self.assertEqual(self.client.post(f"/api/payouts/ledger/{self.ledger.id}/approve/").status_code, 403)
        self.assertEqual(self.client.post(f"/api/payouts/ledger/{self.ledger.id}/mark_paid/").status_code, 403)

    def test_admin_payout_approval_requires_no_open_dispute_and_24h_hold(self):
        dispute = Dispute.objects.create(
            booking=self.booking,
            opened_by=self.customer,
            requested_resolution=Dispute.RequestedResolution.REFUND,
            reason="Test dispute",
        )
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.post(f"/api/payouts/ledger/{self.ledger.id}/approve/").status_code, 400)

        dispute.mark_resolved(Dispute.AdminDecision.REJECT_CLAIM, self.admin, "Resolved")
        self.assertEqual(self.client.post(f"/api/payouts/ledger/{self.ledger.id}/approve/").status_code, 200)

        # Immediate mark_paid must fail due to 24h anti-fraud hold
        self.assertEqual(self.client.post(f"/api/payouts/ledger/{self.ledger.id}/mark_paid/").status_code, 400)

        PayoutLedger.objects.filter(id=self.ledger.id).update(approved_at=timezone.now() - timedelta(hours=25))
        self.assertEqual(self.client.post(f"/api/payouts/ledger/{self.ledger.id}/mark_paid/").status_code, 200)
