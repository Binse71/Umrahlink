from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from accounts.models import ProviderProfile
from bookings.models import Booking
from disputes.models import Dispute
from marketplace.models import Service


class DisputeAuthorizationTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.customer = User.objects.create_user(
            username="disp_cust", email="disp_cust@example.com", password="Password123!", role=User.Role.CUSTOMER
        )
        self.outsider = User.objects.create_user(
            username="disp_out", email="disp_out@example.com", password="Password123!", role=User.Role.CUSTOMER
        )
        self.provider_user = User.objects.create_user(
            username="disp_prov", email="disp_prov@example.com", password="Password123!", role=User.Role.PROVIDER
        )
        self.admin = User.objects.create_user(
            username="disp_admin", email="disp_admin@example.com", password="Password123!", role=User.Role.ADMIN, is_staff=True
        )
        self.provider = ProviderProfile.objects.create(
            user=self.provider_user,
            professional_name="Dispute Provider",
            city="Makkah",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_ASSISTANT,
            title="Dispute Service",
            description="Test",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("100.00"),
            currency="USD",
        )
        self.booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            status=Booking.Status.ACCEPTED,
            escrow_status=Booking.EscrowStatus.HELD,
        )

    def test_participant_can_open_dispute_and_outsider_is_blocked(self):
        self.client.force_authenticate(user=self.outsider)
        res_out = self.client.post(
            "/api/disputes/",
            data={"booking": self.booking.id, "requested_resolution": "REFUND", "reason": "Unauthorized"},
            format="json",
        )
        self.assertEqual(res_out.status_code, 403)

        self.client.force_authenticate(user=self.customer)
        res_ok = self.client.post(
            "/api/disputes/",
            data={"booking": self.booking.id, "requested_resolution": "REFUND", "reason": "Provider delayed"},
            format="json",
        )
        self.assertEqual(res_ok.status_code, 201)
        dispute_id = res_ok.data["id"]

        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(f"/api/disputes/{dispute_id}/").status_code, 404)

        self.client.force_authenticate(user=self.customer)
        self.assertEqual(
            self.client.post(f"/api/disputes/{dispute_id}/move_to_review/", data={}, format="json").status_code,
            403,
        )

        self.client.force_authenticate(user=self.admin)
        self.assertEqual(
            self.client.post(f"/api/disputes/{dispute_id}/move_to_review/", data={}, format="json").status_code,
            200,
        )
