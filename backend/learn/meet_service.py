from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
from datetime import datetime, timedelta
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings
from django.utils import timezone as dj_timezone

from core.notifications import notify_division_event

from .booking_models import BookingStatus, LessonBooking
from .bookings_service import (
    NO_SHOW_WAIT_MINUTES,
    BookingConflictError,
    BookingPermissionError,
    BookingValidationError,
)
from .meet_models import LessonMeeting, TeacherGoogleAuth
from .models import TeacherProfile

MEET_URL_RE = re.compile(
    r"^https://meet\.google\.com/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup/[A-Za-z0-9_-]+)(?:\?.*)?$"
)


def _get_encryption_key_bytes() -> bytes:
    configured = getattr(settings, "LINK_LEARN_GOOGLE_TOKEN_KEY", "").strip()
    source = configured or settings.SECRET_KEY
    return hashlib.sha256(source.encode("utf-8")).digest()


def _xor_keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    blocks = []
    counter = 0
    while sum(len(b) for b in blocks) < length:
        blocks.append(hashlib.sha256(key + nonce + counter.to_bytes(4, "big")).digest())
        counter += 1
    return b"".join(blocks)[:length]


def encrypt_google_token(raw_token: str) -> str:
    if not raw_token:
        return ""
    try:
        from cryptography.fernet import Fernet

        key_b64 = base64.urlsafe_b64encode(_get_encryption_key_bytes())
        return "fernet:" + Fernet(key_b64).encrypt(raw_token.encode("utf-8")).decode("utf-8")
    except ImportError:
        key = _get_encryption_key_bytes()
        nonce = os.urandom(16)
        plain = raw_token.encode("utf-8")
        stream = _xor_keystream(key, nonce, len(plain))
        cipher = bytes(a ^ b for a, b in zip(plain, stream))
        mac = hmac.new(key, nonce + cipher, hashlib.sha256).digest()
        return (
            "v1:"
            + base64.urlsafe_b64encode(nonce).decode("ascii")
            + ":"
            + base64.urlsafe_b64encode(cipher).decode("ascii")
            + ":"
            + base64.urlsafe_b64encode(mac).decode("ascii")
        )


def decrypt_google_token(encrypted_token: str) -> str:
    if not encrypted_token:
        return ""
    if encrypted_token.startswith("fernet:"):
        from cryptography.fernet import Fernet

        key_b64 = base64.urlsafe_b64encode(_get_encryption_key_bytes())
        return Fernet(key_b64).decrypt(encrypted_token[7:].encode("utf-8")).decode("utf-8")
    if encrypted_token.startswith("v1:"):
        _, nonce_b64, cipher_b64, mac_b64 = encrypted_token.split(":", 3)
        key = _get_encryption_key_bytes()
        nonce = base64.urlsafe_b64decode(nonce_b64)
        cipher = base64.urlsafe_b64decode(cipher_b64)
        mac = base64.urlsafe_b64decode(mac_b64)
        expected = hmac.new(key, nonce + cipher, hashlib.sha256).digest()
        if not hmac.compare_digest(mac, expected):
            raise ValueError("Invalid token MAC.")
        stream = _xor_keystream(key, nonce, len(cipher))
        return bytes(a ^ b for a, b in zip(cipher, stream)).decode("utf-8")
    raise ValueError("Unsupported encrypted token format.")


def validate_google_meet_url(url: str) -> str:
    cleaned = (url or "").strip()
    if not MEET_URL_RE.match(cleaned):
        raise BookingValidationError(
            "Meeting link must be a valid Google Meet URL (e.g. https://meet.google.com/abc-defg-hij)."
        )
    return cleaned


def is_google_oauth_configured() -> bool:
    return bool(
        getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "").strip()
        and getattr(settings, "GOOGLE_OAUTH_CLIENT_SECRET", "").strip()
    )


def is_google_oauth_available_for_teacher(teacher: TeacherProfile | None = None) -> bool:
    if not is_google_oauth_configured():
        return False
    if bool(getattr(settings, "GOOGLE_OAUTH_PUBLIC_ENABLED", False)):
        return True
    allowed = getattr(settings, "GOOGLE_OAUTH_ALLOWED_EMAILS", set()) or set()
    if teacher is None:
        return False
    email = (getattr(teacher.membership.user, "email", "") or "").strip().lower()
    return bool(email and email in allowed)


def build_google_oauth_state(teacher: TeacherProfile) -> str:
    payload = f"teacher:{teacher.id}"
    sig = hmac.new(_get_encryption_key_bytes(), payload.encode("utf-8"), hashlib.sha256).hexdigest()[:24]
    return f"{payload}:{sig}"


def validate_google_oauth_state(teacher: TeacherProfile, state: str) -> None:
    expected = build_google_oauth_state(teacher)
    if not state or not hmac.compare_digest(state.strip(), expected):
        raise BookingValidationError("Invalid or mismatched Google OAuth state parameter.")


def build_google_oauth_url(teacher: TeacherProfile) -> str:
    if not is_google_oauth_configured():
        raise BookingValidationError(
            "Google Calendar OAuth is not configured on this server; you can still attach a verified Google Meet link manually."
        )
    if not is_google_oauth_available_for_teacher(teacher):
        raise BookingValidationError(
            "Automatic Google Calendar connection is restricted to authorized test users pending Google verification; you can still attach a verified Google Meet link manually."
        )
    params = {
        "client_id": settings.GOOGLE_OAUTH_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_OAUTH_REDIRECT_URI,
        "response_type": "code",
        "scope": "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email",
        "access_type": "offline",
        "prompt": "consent",
        "state": build_google_oauth_state(teacher),
    }
    return f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"


def connect_google_oauth_code(*, teacher: TeacherProfile, code: str, state: str = "") -> TeacherGoogleAuth:
    if not is_google_oauth_configured():
        raise BookingValidationError("Google Calendar OAuth is not configured on this server.")
    if not is_google_oauth_available_for_teacher(teacher):
        raise BookingValidationError(
            "Automatic Google Calendar connection is restricted to authorized test users pending Google verification."
        )
    if state:
        validate_google_oauth_state(teacher, state)

    payload = urlencode(
        {
            "code": code,
            "client_id": settings.GOOGLE_OAUTH_CLIENT_ID,
            "client_secret": settings.GOOGLE_OAUTH_CLIENT_SECRET,
            "redirect_uri": settings.GOOGLE_OAUTH_REDIRECT_URI,
            "grant_type": "authorization_code",
        }
    ).encode("utf-8")
    req = Request("https://oauth2.googleapis.com/token", data=payload, method="POST")
    req.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urlopen(req, timeout=15) as resp:
            token_data = json.loads(resp.read().decode("utf-8"))
    except HTTPError as exc:
        raise BookingValidationError(f"Google OAuth token exchange failed (HTTP {exc.code}).") from exc

    refresh_token = token_data.get("refresh_token", "")
    if not refresh_token:
        raise BookingValidationError("Google did not return a refresh token; please re-consent with offline access.")

    google_email = ""
    access_token = token_data.get("access_token", "")
    if access_token:
        try:
            u_req = Request("https://www.googleapis.com/oauth2/v2/userinfo", method="GET")
            u_req.add_header("Authorization", f"Bearer {access_token}")
            with urlopen(u_req, timeout=10) as u_resp:
                u_data = json.loads(u_resp.read().decode("utf-8"))
                google_email = str(u_data.get("email") or "").strip()
        except Exception:
            google_email = ""

    auth, _ = TeacherGoogleAuth.objects.get_or_create(teacher=teacher)
    auth.encrypted_refresh_token = encrypt_google_token(refresh_token)
    auth.scopes = str(token_data.get("scope", "")).split()
    if google_email:
        auth.google_email = google_email
    auth.is_connected = True
    auth.connected_at = dj_timezone.now()
    auth.revoked_at = None
    auth.save()
    return auth


def disconnect_google_auth(teacher: TeacherProfile) -> TeacherGoogleAuth:
    auth, _ = TeacherGoogleAuth.objects.get_or_create(teacher=teacher)
    if auth.encrypted_refresh_token:
        try:
            raw_token = decrypt_google_token(auth.encrypted_refresh_token)
            if raw_token:
                data = urllib.parse.urlencode({"token": raw_token}).encode("utf-8")
                req = urllib.request.Request(
                    "https://oauth2.googleapis.com/revoke",
                    data=data,
                    headers={"Content-Type": "application/x-www-form-urlencoded"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=8):
                    pass
        except Exception:
            pass
    auth.encrypted_refresh_token = ""
    auth.is_connected = False
    auth.revoked_at = dj_timezone.now()
    auth.save()
    return auth


def set_manual_meet_link(*, booking: LessonBooking, teacher_user, meet_url: str) -> LessonMeeting:
    if booking.teacher.user_id != teacher_user.id:
        raise BookingPermissionError("Only the assigned teacher can set the lesson meeting link.")
    if booking.booking_status != BookingStatus.CONFIRMED:
        raise BookingConflictError("Meeting links can only be attached to confirmed lessons.")

    validated = validate_google_meet_url(meet_url)
    meeting, _ = LessonMeeting.objects.get_or_create(booking=booking)
    meeting.provider = LessonMeeting.Provider.MANUAL_MEET_LINK
    meeting.status = LessonMeeting.Status.READY
    meeting.meet_url = validated
    meeting.provisioned_by = teacher_user
    meeting.last_error = ""
    meeting.save()

    notify_division_event(
        user=booking.student,
        division="LEARN",
        event_category="MEET_LINK_READY",
        title="Google Meet link ready",
        body=f"Your Google Meet classroom link for {booking.offer_title_snapshot} is ready.",
        actor=teacher_user,
        extra_metadata={"booking_id": booking.id},
    )
    return meeting


def _refresh_google_access_token(auth: TeacherGoogleAuth) -> str:
    refresh_token = decrypt_google_token(auth.encrypted_refresh_token)
    token_payload = urlencode(
        {
            "client_id": settings.GOOGLE_OAUTH_CLIENT_ID,
            "client_secret": settings.GOOGLE_OAUTH_CLIENT_SECRET,
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        }
    ).encode("utf-8")
    token_req = Request("https://oauth2.googleapis.com/token", data=token_payload, method="POST")
    token_req.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urlopen(token_req, timeout=15) as resp:
            access_token = json.loads(resp.read().decode("utf-8")).get("access_token", "")
    except HTTPError as exc:
        if exc.code in (400, 401):
            auth.is_connected = False
            auth.revoked_at = dj_timezone.now()
            auth.save(update_fields=["is_connected", "revoked_at", "updated_at"])
            raise BookingValidationError(
                "Google Calendar access expired or was revoked. Reconnect Google Calendar or attach a manual Meet link."
            ) from exc
        raise BookingValidationError(f"Failed to refresh Google access token (HTTP {exc.code}).") from exc
    if not access_token:
        raise BookingValidationError("Google did not return an access token.")
    return access_token


def provision_google_calendar_meet(*, booking: LessonBooking, teacher_user) -> LessonMeeting:
    if booking.teacher.user_id != teacher_user.id:
        raise BookingPermissionError("Only the assigned teacher can provision a Google Meet link.")
    if booking.booking_status != BookingStatus.CONFIRMED:
        raise BookingConflictError("Meeting links can only be provisioned for confirmed lessons.")
    if not is_google_oauth_configured():
        raise BookingValidationError(
            "Google Calendar OAuth is not configured on this server; attach a verified https://meet.google.com/... link instead."
        )

    auth = TeacherGoogleAuth.objects.filter(teacher=booking.teacher, is_connected=True).first()
    if not auth or not auth.encrypted_refresh_token:
        raise BookingValidationError("Please connect your Google Calendar first or attach a manual Google Meet link.")

    access_token = _refresh_google_access_token(auth)

    event_body = json.dumps(
        {
            "summary": f"Link Learn: {booking.offer_title_snapshot}",
            "start": {"dateTime": booking.start_utc.isoformat(), "timeZone": "UTC"},
            "end": {"dateTime": booking.end_utc.isoformat(), "timeZone": "UTC"},
            "conferenceData": {
                "createRequest": {
                    "requestId": f"learn-booking-{booking.id}",
                    "conferenceSolutionKey": {"type": "hangoutsMeet"},
                }
            },
        }
    ).encode("utf-8")
    cal_req = Request(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
        data=event_body,
        method="POST",
    )
    cal_req.add_header("Authorization", f"Bearer {access_token}")
    cal_req.add_header("Content-Type", "application/json")
    try:
        with urlopen(cal_req, timeout=15) as resp:
            event_data = json.loads(resp.read().decode("utf-8"))
    except HTTPError as exc:
        meeting_err, _ = LessonMeeting.objects.get_or_create(booking=booking)
        meeting_err.status = LessonMeeting.Status.FAILED
        meeting_err.last_error = f"Google Calendar API HTTP {exc.code}"
        meeting_err.save(update_fields=["status", "last_error", "updated_at"])
        raise BookingValidationError(
            f"Google Calendar event creation failed (HTTP {exc.code}). You can attach a manual Google Meet link instead."
        ) from exc

    hangout_link = validate_google_meet_url(event_data.get("hangoutLink") or "")
    meeting, _ = LessonMeeting.objects.get_or_create(booking=booking)
    meeting.provider = LessonMeeting.Provider.GOOGLE_CALENDAR_API
    meeting.status = LessonMeeting.Status.READY
    meeting.meet_url = hangout_link
    meeting.google_event_id = str(event_data.get("id") or "")
    meeting.provisioned_by = teacher_user
    meeting.last_error = ""
    meeting.save()
    return meeting


def update_google_calendar_event(*, booking: LessonBooking) -> None:
    meeting = getattr(booking, "meeting", None)
    if not meeting or not meeting.google_event_id or not is_google_oauth_configured():
        return
    auth = TeacherGoogleAuth.objects.filter(teacher=booking.teacher, is_connected=True).first()
    if not auth or not auth.encrypted_refresh_token:
        return
    try:
        access_token = _refresh_google_access_token(auth)
        body = json.dumps(
            {
                "start": {"dateTime": booking.start_utc.isoformat(), "timeZone": "UTC"},
                "end": {"dateTime": booking.end_utc.isoformat(), "timeZone": "UTC"},
            }
        ).encode("utf-8")
        req = Request(
            f"https://www.googleapis.com/calendar/v3/calendars/primary/events/{meeting.google_event_id}",
            data=body,
            method="PATCH",
        )
        req.add_header("Authorization", f"Bearer {access_token}")
        req.add_header("Content-Type", "application/json")
        with urlopen(req, timeout=15):
            pass
        if meeting.last_error:
            meeting.last_error = ""
            meeting.save(update_fields=["last_error", "updated_at"])
    except Exception as exc:
        meeting.last_error = f"Calendar reschedule sync failed: {exc}"[:250]
        meeting.save(update_fields=["last_error", "updated_at"])


def cancel_google_calendar_event(*, booking: LessonBooking) -> None:
    meeting = getattr(booking, "meeting", None)
    if not meeting or not meeting.google_event_id or not is_google_oauth_configured():
        return
    auth = TeacherGoogleAuth.objects.filter(teacher=booking.teacher, is_connected=True).first()
    if not auth or not auth.encrypted_refresh_token:
        return
    try:
        access_token = _refresh_google_access_token(auth)
        req = Request(
            f"https://www.googleapis.com/calendar/v3/calendars/primary/events/{meeting.google_event_id}",
            method="DELETE",
        )
        req.add_header("Authorization", f"Bearer {access_token}")
        with urlopen(req, timeout=15):
            pass
        meeting.last_error = ""
        meeting.save(update_fields=["last_error", "updated_at"])
    except Exception as exc:
        meeting.last_error = f"Calendar cancel sync failed: {exc}"[:250]
        meeting.save(update_fields=["last_error", "updated_at"])


def get_classroom_payload(*, booking: LessonBooking, user, now: datetime | None = None) -> dict:
    now = now or dj_timezone.now()
    if user.id == booking.student_id:
        viewer_role = "STUDENT"
    elif user.id == booking.teacher.user_id:
        viewer_role = "TEACHER"
    else:
        raise BookingPermissionError("You do not have access to this lesson classroom.")

    meeting = getattr(booking, "meeting", None)
    evidence = getattr(booking, "attendance_evidence", None)
    can_expose_meet = booking.booking_status in (BookingStatus.CONFIRMED, BookingStatus.COMPLETED)
    can_report_noshow = (
        booking.booking_status == BookingStatus.CONFIRMED
        and now >= booking.start_utc + timedelta(minutes=NO_SHOW_WAIT_MINUTES)
    )
    can_open_dispute = (
        viewer_role == "STUDENT"
        and booking.booking_status == BookingStatus.COMPLETED
        and booking.dispute_status == "NONE"
        and (not booking.dispute_window_ends_at or now <= booking.dispute_window_ends_at)
    )

    return {
        "booking_id": booking.id,
        "viewer_role": viewer_role,
        "offer_title": booking.offer_title_snapshot,
        "teacher_id": booking.teacher_id,
        "teacher_name": booking.teacher.display_name,
        "student_name": booking.student.get_full_name() or booking.student.email,
        "booking_status": booking.booking_status,
        "delivery_status": booking.delivery_status,
        "payment_status": booking.payment_status,
        "dispute_status": booking.dispute_status,
        "start_utc": booking.start_utc.isoformat(),
        "end_utc": booking.end_utc.isoformat(),
        "duration_minutes": booking.duration_minutes,
        "student_timezone": booking.student_timezone,
        "teacher_timezone": booking.teacher_timezone,
        "is_trial": booking.is_trial,
        "learning_goal": booking.learning_goal,
        "meeting": {
            "status": meeting.status if meeting else LessonMeeting.Status.NOT_PROVISIONED,
            "provider": meeting.provider if meeting else "",
            "meet_url": meeting.meet_url if (meeting and can_expose_meet) else "",
        },
        "attendance": {
            "teacher_checked_in_at": evidence.teacher_checked_in_at.isoformat() if (evidence and evidence.teacher_checked_in_at) else None,
            "student_checked_in_at": evidence.student_checked_in_at.isoformat() if (evidence and evidence.student_checked_in_at) else None,
            "no_show_reported_role": evidence.no_show_reported_role if evidence else "",
            "no_show_reported_at": evidence.no_show_reported_at.isoformat() if (evidence and evidence.no_show_reported_at) else None,
        },
        "can_report_noshow": can_report_noshow,
        "can_open_dispute": can_open_dispute,
        "dispute_window_ends_at": booking.dispute_window_ends_at.isoformat() if booking.dispute_window_ends_at else None,
    }
