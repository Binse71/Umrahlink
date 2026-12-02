from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from .booking_models import LessonBooking
from .models import TeacherProfile


class LearnerProfile(models.Model):
    class AgeGroup(models.TextChoices):
        ADULT = "ADULT", "Adult"
        CHILD = "CHILD", "Child (Guardian-Managed)"

    parent_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_learner_profiles",
    )
    display_name = models.CharField(max_length=120)
    age_group = models.CharField(max_length=16, choices=AgeGroup.choices, default=AgeGroup.ADULT)
    birth_year = models.PositiveSmallIntegerField(null=True, blank=True)
    guardian_consent_accepted = models.BooleanField(default=False)
    guardian_consent_at = models.DateTimeField(null=True, blank=True)
    learning_notes = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class LearnReview(models.Model):
    booking = models.OneToOneField(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="review",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_reviews_written",
    )
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="reviews",
    )
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class LearnMessage(models.Model):
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_messages_sent",
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
