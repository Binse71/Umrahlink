from django.conf import settings
from django.db import models

from .booking_models import LessonBooking
from .models import TeacherProfile


class TeacherGoogleAuth(models.Model):
    teacher = models.OneToOneField(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="google_auth",
    )
    google_email = models.EmailField(blank=True, default="")
    encrypted_refresh_token = models.TextField(blank=True, default="")
    scopes = models.JSONField(default=list, blank=True)
    is_connected = models.BooleanField(default=False)
    connected_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"TeacherGoogleAuth<{self.teacher_id}> connected={self.is_connected}"


class LessonMeeting(models.Model):
    class Provider(models.TextChoices):
        GOOGLE_CALENDAR_API = "GOOGLE_CALENDAR_API", "Google Calendar API"
        MANUAL_MEET_LINK = "MANUAL_MEET_LINK", "Manual Google Meet Link"

    class Status(models.TextChoices):
        NOT_PROVISIONED = "NOT_PROVISIONED", "Not Provisioned"
        READY = "READY", "Ready"
        FAILED = "FAILED", "Failed"
        CANCELLED = "CANCELLED", "Cancelled"

    booking = models.OneToOneField(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="meeting",
    )
    provider = models.CharField(
        max_length=24,
        choices=Provider.choices,
        default=Provider.MANUAL_MEET_LINK,
    )
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.NOT_PROVISIONED,
    )
    meet_url = models.URLField(max_length=500, blank=True, default="")
    google_event_id = models.CharField(max_length=200, blank=True, default="")
    provisioned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learn_meetings_provisioned",
    )
    last_error = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"LessonMeeting<booking={self.booking_id}> {self.status}"
