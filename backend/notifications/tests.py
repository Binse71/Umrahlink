from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings

from .models import NotificationDelivery
from .services import notify_user

User = get_user_model()


@override_settings(EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend")
class NotificationEmailDeliveryTests(TestCase):
    @patch("notifications.services.send_mail", return_value=0)
    def test_notify_user_marks_email_delivery_failed_when_no_messages_are_sent(self, mocked_send_mail):
        user = User.objects.create_user(
            username="delivery_check_user",
            email="delivery-check@example.com",
            password="StrongPass123!",
        )

        notification = notify_user(
            user=user,
            title="Welcome to Umrah Link",
            body="Testing email delivery status.",
        )

        delivery = notification.deliveries.get(channel=NotificationDelivery.Channel.EMAIL)
        self.assertEqual(delivery.status, NotificationDelivery.Status.FAILED)
        self.assertIn("error", delivery.response_payload)
        mocked_send_mail.assert_called_once()
