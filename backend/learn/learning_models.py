from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from core.models import PrivateDocument

from .booking_models import LessonBooking
from .models import TeacherProfile
from .phase54_models import LearnerProfile


class LearningGoal(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        COMPLETED = "COMPLETED", "Completed"
        ARCHIVED = "ARCHIVED", "Archived"

    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="learning_goals",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_goals",
    )
    learner_profile = models.ForeignKey(
        LearnerProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learning_goals",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True, default="")
    target_date = models.DateField(null=True, blank=True)
    progress_percent = models.PositiveSmallIntegerField(
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-created_at"]


class HomeworkAssignment(models.Model):
    class Status(models.TextChoices):
        ASSIGNED = "ASSIGNED", "Assigned"
        SUBMITTED = "SUBMITTED", "Submitted"
        REVISION_REQUESTED = "REVISION_REQUESTED", "Revision Requested"
        APPROVED = "APPROVED", "Approved"

    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="homework_assignments",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_homework",
    )
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="homework_assignments",
    )
    goal = models.ForeignKey(
        LearningGoal,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="homework_assignments",
    )
    title = models.CharField(max_length=180)
    instructions = models.TextField()
    due_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.ASSIGNED)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class HomeworkSubmission(models.Model):
    class Decision(models.TextChoices):
        PENDING = "PENDING", "Pending Review"
        APPROVED = "APPROVED", "Approved"
        REVISION_REQUESTED = "REVISION_REQUESTED", "Revision Requested"

    assignment = models.ForeignKey(
        HomeworkAssignment,
        on_delete=models.CASCADE,
        related_name="submissions",
    )
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_homework_submissions",
    )
    submission_text = models.TextField()
    attachment = models.ForeignKey(
        PrivateDocument,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="homework_submissions",
    )
    teacher_feedback = models.TextField(blank=True, default="")
    decision = models.CharField(max_length=24, choices=Decision.choices, default=Decision.PENDING)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class LessonNote(models.Model):
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="notes",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_lesson_notes",
    )
    content = models.TextField()
    is_private_teacher_note = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class LearningResource(models.Model):
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="learning_resources",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_resources",
    )
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learning_resources",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True, default="")
    document = models.ForeignKey(
        PrivateDocument,
        on_delete=models.CASCADE,
        related_name="learning_resources",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
