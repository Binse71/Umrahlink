from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core import mail
from django.test import override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APITestCase

from accounts.models import ProviderProfile
from notifications.models import Notification, NotificationDelivery

User = get_user_model()


class ProviderRegistrationValidationTests(APITestCase):
    register_url = "/api/auth/register/provider/"

    def _payload(self, **overrides):
        payload = {
            "username": "provider_user",
            "email": "provider@example.com",
            "password": "StrongPass123!",
            "first_name": "Provider",
            "last_name": "User",
            "phone_number": "",
            "professional_name": "Trusted Provider",
            "base_locations": ["Makkah"],
            "supported_languages": ["Arabic"],
            "years_experience": "2",
            "bio": "Guided step-by-step Umrah support.",
            "credentials_summary": "UMRAH_BADAL_SUPPORT",
            "profile_photo": SimpleUploadedFile("profile.jpg", b"fake-image-bytes", content_type="image/jpeg"),
        }
        payload.update(overrides)
        return payload

    def test_register_provider_rejects_bio_with_numbers(self):
        response = self.client.post(
            self.register_url,
            data=self._payload(bio="I can help 24/7"),
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("bio", response.data)

    def test_register_provider_rejects_private_contact_phrase(self):
        response = self.client.post(
            self.register_url,
            data=self._payload(bio="Please contact me privately for details."),
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("bio", response.data)

    def test_register_provider_rejects_free_text_bio(self):
        response = self.client.post(
            self.register_url,
            data=self._payload(bio="Trusted provider with calm support."),
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("bio", response.data)

    def test_register_provider_rejects_multiple_locations(self):
        response = self.client.post(
            self.register_url,
            data=self._payload(base_locations=["Makkah", "Madinah"]),
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("base_locations", response.data)

    def test_register_provider_rejects_free_text_credentials(self):
        response = self.client.post(
            self.register_url,
            data=self._payload(credentials_summary="Call me for details"),
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("credentials_summary", response.data)

    def test_register_provider_accepts_checklist_payload(self):
        response = self.client.post(
            self.register_url,
            data=self._payload(
                base_locations=["Madinah"],
                credentials_summary="UMRAH_BADAL_SUPPORT,ON_TIME_UPDATES",
            ),
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        self.assertIn("token", response.data)
        self.assertEqual(response.data["user"]["role"], "PROVIDER")

    def test_register_provider_photo_is_retrievable_from_photo_endpoint(self):
        response = self.client.post(
            self.register_url,
            data=self._payload(),
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        user_id = response.data["user"]["id"]
        profile = ProviderProfile.objects.get(user_id=user_id)
        photo_response = self.client.get(f"/api/marketplace/providers/{profile.id}/photo/")

        self.assertEqual(photo_response.status_code, 200)
        self.assertEqual(photo_response["Content-Type"], "image/jpeg")
        self.assertEqual(photo_response.content, b"fake-image-bytes")

    def test_provider_profile_patch_rejects_private_contact_bio(self):
        register_response = self.client.post(
            self.register_url,
            data=self._payload(),
            format="multipart",
        )
        self.assertEqual(register_response.status_code, 201)
        token = register_response.data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")

        patch_response = self.client.patch(
            "/api/auth/provider/profile/",
            data={"bio": "DM me privately please"},
            format="json",
        )

        self.assertEqual(patch_response.status_code, 400)
        self.assertIn("bio", patch_response.data)


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class RegistrationNotificationTests(APITestCase):
    def test_customer_registration_sends_welcome_email_notification(self):
        payload = {
            "username": "customer_user",
            "email": "customer@example.com",
            "password": "StrongPass123!",
            "first_name": "Customer",
            "last_name": "User",
            "phone_number": "",
            "preferred_languages": ["English"],
            "country": "Saudi Arabia",
            "city": "Makkah",
        }

        response = self.client.post("/api/auth/register/customer/", data=payload, format="json")

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email=payload["email"])
        notification = Notification.objects.filter(user=user, title="Welcome to Umrah Link").first()
        self.assertIsNotNone(notification)

        delivery = notification.deliveries.get(channel=NotificationDelivery.Channel.EMAIL)
        self.assertEqual(delivery.status, NotificationDelivery.Status.SENT)
        self.assertEqual(delivery.destination, payload["email"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [payload["email"]])


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    FRONTEND_BASE_URL="https://linkumrah.com",
)
class PasswordResetTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="reset_user",
            email="reset-user@example.com",
            password="StrongPass123!",
            role=User.Role.CUSTOMER,
        )

    def test_password_reset_request_sends_email_with_reset_link(self):
        response = self.client.post(
            "/api/auth/password/reset/request/",
            data={"email": self.user.email},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, [self.user.email])
        self.assertIn("/password/reset?uid=", message.body)
        self.assertIn("&token=", message.body)

    def test_password_reset_request_is_generic_for_unknown_email(self):
        response = self.client.post(
            "/api/auth/password/reset/request/",
            data={"email": "unknown@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)
        self.assertIn("If an account exists", response.data["detail"])

    def test_password_reset_confirm_updates_password(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        token = default_token_generator.make_token(self.user)

        response = self.client.post(
            "/api/auth/password/reset/confirm/",
            data={
                "uid": uid,
                "token": token,
                "new_password": "BrandNewPass123!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("BrandNewPass123!"))

    def test_password_reset_confirm_rejects_invalid_token(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))

        response = self.client.post(
            "/api/auth/password/reset/confirm/",
            data={
                "uid": uid,
                "token": "invalid-token",
                "new_password": "BrandNewPass123!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_customer_registration_notifies_platform_admin(self):
        admin = User.objects.create_user(
            username="platform_admin",
            email="platform-admin@example.com",
            password="StrongPass123!",
            role=User.Role.ADMIN,
            is_staff=True,
        )

        payload = {
            "username": "customer_alert",
            "email": "customer-alert@example.com",
            "password": "StrongPass123!",
            "first_name": "Customer",
            "last_name": "Alert",
            "phone_number": "",
            "country": "Saudi Arabia",
            "city": "Makkah",
        }

        response = self.client.post("/api/auth/register/customer/", data=payload, format="json")

        self.assertEqual(response.status_code, 201)
        customer = User.objects.get(email=payload["email"])

        admin_notification = Notification.objects.filter(
            user=admin,
            title="Someone registered",
        ).first()
        self.assertIsNotNone(admin_notification)
        self.assertIn(customer.email, admin_notification.body)

        admin_delivery = admin_notification.deliveries.get(channel=NotificationDelivery.Channel.EMAIL)
        self.assertEqual(admin_delivery.status, NotificationDelivery.Status.SENT)
        self.assertEqual(admin_delivery.destination, admin.email)
        self.assertEqual(len(mail.outbox), 2)

    def test_provider_registration_sends_welcome_email_notification(self):
        payload = {
            "username": "provider_notify",
            "email": "provider-notify@example.com",
            "password": "StrongPass123!",
            "first_name": "Provider",
            "last_name": "Notify",
            "phone_number": "",
            "professional_name": "Trusted Provider",
            "base_locations": ["Makkah"],
            "supported_languages": ["Arabic"],
            "years_experience": "2",
            "bio": "Guided step-by-step Umrah support.",
            "credentials_summary": "UMRAH_BADAL_SUPPORT",
            "profile_photo": SimpleUploadedFile("profile.jpg", b"fake-image-bytes", content_type="image/jpeg"),
        }

        response = self.client.post("/api/auth/register/provider/", data=payload, format="multipart")

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email=payload["email"])
        notification = Notification.objects.filter(user=user, title="Welcome to Umrah Link").first()
        self.assertIsNotNone(notification)

        delivery = notification.deliveries.get(channel=NotificationDelivery.Channel.EMAIL)
        self.assertEqual(delivery.status, NotificationDelivery.Status.SENT)
        self.assertEqual(delivery.destination, payload["email"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [payload["email"]])
