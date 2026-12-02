from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from accounts.models import ProviderProfile
from bookings.models import Booking
from marketplace.models import Service
from messaging.models import BookingThread


class MessagingAuthorizationTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.customer = User.objects.create_user(
            username="msg_cust", email="msg_cust@example.com", password="Password123!", role=User.Role.CUSTOMER
        )
        self.outsider = User.objects.create_user(
            username="msg_out", email="msg_out@example.com", password="Password123!", role=User.Role.CUSTOMER
        )
        self.provider_user = User.objects.create_user(
            username="msg_prov", email="msg_prov@example.com", password="Password123!", role=User.Role.PROVIDER
        )
        self.provider = ProviderProfile.objects.create(
            user=self.provider_user,
            professional_name="Messaging Provider",
            city="Makkah",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            is_accepting_bookings=True,
        )
        self.service = Service.objects.create(
            provider=self.provider,
            service_type=Service.ServiceType.UMRAH_ASSISTANT,
            title="Messaging Service",
            description="Test",
            city_scope=Service.CityScope.MAKKAH,
            price_amount=Decimal("100.00"),
            currency="USD",
        )
        self.unpaid_booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            status=Booking.Status.REQUESTED,
            escrow_status=Booking.EscrowStatus.UNPAID,
        )
        self.paid_booking = Booking.objects.create(
            customer=self.customer,
            provider=self.provider,
            service=self.service,
            status=Booking.Status.ACCEPTED,
            escrow_status=Booking.EscrowStatus.HELD,
        )

    def test_chat_locked_until_paid_and_restricted_to_participants(self):
        self.client.force_authenticate(user=self.customer)
        res_unpaid = self.client.post("/api/messaging/threads/", data={"booking": self.unpaid_booking.id}, format="json")
        self.assertEqual(res_unpaid.status_code, 400)

        res_paid = self.client.post("/api/messaging/threads/", data={"booking": self.paid_booking.id}, format="json")
        self.assertEqual(res_paid.status_code, 201)
        thread_id = res_paid.data["id"]

        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(f"/api/messaging/threads/{thread_id}/").status_code, 404)
        self.assertEqual(
            self.client.post("/api/messaging/messages/", data={"thread": thread_id, "body": "Hi"}, format="json").status_code,
            403,
        )

        self.client.force_authenticate(user=self.provider_user)
        res_msg = self.client.post("/api/messaging/messages/", data={"thread": thread_id, "body": "Salam"}, format="json")
        self.assertEqual(res_msg.status_code, 201)
