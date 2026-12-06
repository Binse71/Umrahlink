from __future__ import annotations

import io
import json
from datetime import time, timedelta
from decimal import Decimal
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from core.models import Division, ProviderMembership, UserTwoFactorConfig

from .booking_models import BookingStatus, LearnPaymentStatus
from .bookings_service import (
    cancel_lesson_booking,
    create_lesson_booking,
    request_lesson_reschedule,
    respond_lesson_reschedule,
)
from .meet_models import LessonMeeting, TeacherGoogleAuth
from .meet_service import (
    BookingValidationError,
    build_google_oauth_state,
    build_google_oauth_url,
    decrypt_google_token,
    provision_google_calendar_meet,
    set_manual_meet_link,
)
from .models import LearningCategory, LessonOffer, TeacherAvailabilityRule, TeacherProfile

User = get_user_model()


class _FakeHTTPResp:
    def __init__(self, payload: dict):
        self._body = json.dumps(payload).encode("utf-8")

    def read(self) -> bytes:
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


@override_settings(
    GOOGLE_OAUTH_CLIENT_ID="test-client-id.apps.googleusercontent.com",
    GOOGLE_OAUTH_CLIENT_SECRET="test-client-secret",
    GOOGLE_OAUTH_REDIRECT_URI="http://localhost:3000/dashboard/learn/teacher?google_oauth=callback",
    LINK_LEARN_GOOGLE_TOKEN_KEY="phase102-test-encryption-key",
)
class Phase102GoogleMeetIntegrationTests(APITestCase):
    def setUp(self):
        self.teacher_user = User.objects.create_user(
            username="p102_teacher",
            email="p102_teacher@example.com",
            password="StrongPassword123!",
            role="PROVIDER",
            is_active=True,
        )
        UserTwoFactorConfig.objects.create(
            user=self.teacher_user,
            is_enabled=True,
            secret_key="JBSWY3DPEHPK3PXP",
        )
        m = ProviderMembership.objects.create(
            user=self.teacher_user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.teacher = TeacherProfile.objects.create(
            membership=m,
            display_name="Ustadh Google Meet",
            timezone="UTC",
            application_status="APPROVED",
            is_discoverable=True,
        )
        for dow in range(7):
            TeacherAvailabilityRule.objects.create(
                teacher=self.teacher,
                day_of_week=dow,
                start_time=time(6, 0),
                end_time=time(22, 0),
                is_active=True,
            )
        self.cat = LearningCategory.objects.create(slug="p102-cat", name_en="Quran", name_ar="القرآن")
        self.offer = LessonOffer.objects.create(
            teacher=self.teacher,
            category=self.cat,
            title="Tajweed Live",
            duration_minutes=60,
            price_usd=Decimal("40.00"),
            is_trial=False,
            package_lessons_count=1,
            intended_age_group="ADULT",
            is_active=True,
        )
        self.student = User.objects.create_user(
            username="p102_student",
            email="p102_student@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )
        start = (dj_timezone.now().astimezone(ZoneInfo("UTC")) + timedelta(days=3)).replace(
            hour=10, minute=0, second=0, microsecond=0
        )
        self.booking = create_lesson_booking(student=self.student, offer=self.offer, start_utc=start)
        self.booking.booking_status = BookingStatus.CONFIRMED
        self.booking.payment_status = LearnPaymentStatus.PAID
        self.booking.save()

    def test_oauth_url_state_validation_encrypted_token_and_disconnect(self):
        url = build_google_oauth_url(self.teacher)
        qs = parse_qs(urlparse(url).query)
        self.assertEqual(qs["redirect_uri"][0], "http://localhost:3000/dashboard/learn/teacher?google_oauth=callback")
        self.assertIn("https://www.googleapis.com/auth/calendar.events", qs["scope"][0])
        self.assertIn("https://www.googleapis.com/auth/userinfo.email", qs["scope"][0])
        expected_state = build_google_oauth_state(self.teacher)
        self.assertEqual(qs["state"][0], expected_state)

        self.client.force_authenticate(user=self.teacher_user)

        # Invalid/tampered state must fail with 400
        bad = self.client.post(
            "/api/v2/learn/teacher/google/connect/",
            {"code": "auth-code-1", "state": "teacher:99999:tampered"},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)

        def fake_urlopen(req, timeout=15):
            if "oauth2.googleapis.com/token" in req.full_url:
                return _FakeHTTPResp({"access_token": "ya29.test", "refresh_token": "1//raw-refresh-secret", "scope": "calendar.events userinfo.email"})
            if "oauth2/v2/userinfo" in req.full_url:
                return _FakeHTTPResp({"email": "binse71@gmail.com"})
            raise AssertionError(f"Unexpected URL {req.full_url}")

        with patch("learn.meet_service.urlopen", side_effect=fake_urlopen):
            ok = self.client.post(
                "/api/v2/learn/teacher/google/connect/",
                {"code": "auth-code-1", "state": expected_state},
                format="json",
            )
        self.assertEqual(ok.status_code, 200)
        self.assertTrue(ok.data["is_connected"])
        self.assertEqual(ok.data["google_email"], "binse71@gmail.com")

        auth = TeacherGoogleAuth.objects.get(teacher=self.teacher)
        self.assertNotIn("1//raw-refresh-secret", auth.encrypted_refresh_token)
        self.assertEqual(decrypt_google_token(auth.encrypted_refresh_token), "1//raw-refresh-secret")

        # Disconnect clears encrypted token
        disc = self.client.post("/api/v2/learn/teacher/google/disconnect/", {}, format="json")
        self.assertEqual(disc.status_code, 200)
        self.assertFalse(disc.data["is_connected"])
        auth.refresh_from_db()
        self.assertEqual(auth.encrypted_refresh_token, "")

    def test_calendar_provision_reschedule_patch_and_cancel_delete(self):
        from .meet_service import encrypt_google_token

        TeacherGoogleAuth.objects.create(
            teacher=self.teacher,
            google_email="binse71@gmail.com",
            encrypted_refresh_token=encrypt_google_token("1//valid-refresh"),
            is_connected=True,
        )
        calls = []

        def fake_urlopen(req, timeout=15):
            calls.append((req.get_method(), req.full_url))
            if "oauth2.googleapis.com/token" in req.full_url:
                return _FakeHTTPResp({"access_token": "ya29.fresh"})
            if req.get_method() == "POST" and "/calendars/primary/events" in req.full_url:
                return _FakeHTTPResp({"id": "evt_123", "hangoutLink": "https://meet.google.com/abc-defg-hij"})
            if req.get_method() in ("PATCH", "DELETE") and "/calendars/primary/events/evt_123" in req.full_url:
                return _FakeHTTPResp({})
            raise AssertionError(f"Unexpected call {req.get_method()} {req.full_url}")

        with patch("learn.meet_service.urlopen", side_effect=fake_urlopen):
            meeting = provision_google_calendar_meet(booking=self.booking, teacher_user=self.teacher_user)
            self.assertEqual(meeting.status, LessonMeeting.Status.READY)
            self.assertEqual(meeting.google_event_id, "evt_123")
            self.assertEqual(meeting.meet_url, "https://meet.google.com/abc-defg-hij")

            # Reschedule booking -> triggers PATCH
            new_start = self.booking.start_utc + timedelta(hours=2)
            req_obj = request_lesson_reschedule(
                booking=self.booking,
                actor=self.student,
                proposed_start_utc=new_start,
                reason="Time shift",
            )
            respond_lesson_reschedule(reschedule_req=req_obj, actor=self.teacher_user, accept=True)
            self.assertTrue(any(m == "PATCH" and "evt_123" in u for m, u in calls))

            # Cancel booking -> triggers DELETE
            self.booking.refresh_from_db()
            cancel_lesson_booking(booking=self.booking, actor=self.student, reason="Schedule conflict")
            self.assertTrue(any(m == "DELETE" and "evt_123" in u for m, u in calls))

    def test_manual_meet_fallback_and_revoked_token_or_api_failure(self):
        from .meet_service import encrypt_google_token

        # Manual Meet fallback works even without Google OAuth connected
        meeting = set_manual_meet_link(
            booking=self.booking,
            teacher_user=self.teacher_user,
            meet_url="https://meet.google.com/xyz-abcd-efg",
        )
        self.assertEqual(meeting.provider, LessonMeeting.Provider.MANUAL_MEET_LINK)
        self.assertEqual(meeting.status, LessonMeeting.Status.READY)

        # Invalid URL rejected
        with self.assertRaises(BookingValidationError):
            set_manual_meet_link(
                booking=self.booking,
                teacher_user=self.teacher_user,
                meet_url="https://zoom.us/j/123456",
            )

        # Revoked refresh token (HTTP 400 invalid_grant) marks is_connected=False
        auth = TeacherGoogleAuth.objects.create(
            teacher=self.teacher,
            encrypted_refresh_token=encrypt_google_token("1//revoked-token"),
            is_connected=True,
        )

        def revoked_urlopen(req, timeout=15):
            raise HTTPError(req.full_url, 400, "Bad Request", {}, io.BytesIO(b'{"error":"invalid_grant"}'))

        with patch("learn.meet_service.urlopen", side_effect=revoked_urlopen):
            with self.assertRaises(BookingValidationError):
                provision_google_calendar_meet(booking=self.booking, teacher_user=self.teacher_user)

        auth.refresh_from_db()
        self.assertFalse(auth.is_connected)
        self.assertIsNotNone(auth.revoked_at)

        # Calendar API 500 failure records LessonMeeting FAILED status
        auth.is_connected = True
        auth.save(update_fields=["is_connected"])

        def api_fail_urlopen(req, timeout=15):
            if "oauth2.googleapis.com/token" in req.full_url:
                return _FakeHTTPResp({"access_token": "ya29.ok"})
            raise HTTPError(req.full_url, 500, "Server Error", {}, io.BytesIO(b"error"))

        with patch("learn.meet_service.urlopen", side_effect=api_fail_urlopen):
            with self.assertRaises(BookingValidationError):
                provision_google_calendar_meet(booking=self.booking, teacher_user=self.teacher_user)

        meeting.refresh_from_db()
        self.assertEqual(meeting.status, LessonMeeting.Status.FAILED)
        self.assertIn("500", meeting.last_error)
