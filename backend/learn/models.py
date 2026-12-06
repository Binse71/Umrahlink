from decimal import Decimal
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from core.models import PrivateDocument, ProviderMembership
from umrah_link.storage import get_media_storage


class LearningCategory(models.Model):
    slug = models.SlugField(max_length=64, unique=True)
    name_en = models.CharField(max_length=80)
    name_ar = models.CharField(max_length=80)
    description_en = models.CharField(max_length=200)
    description_ar = models.CharField(max_length=200)
    image_path = models.CharField(max_length=255, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "id"]
        verbose_name_plural = "Learning categories"

    def __str__(self) -> str:
        return self.name_en


class TeacherProfile(models.Model):
    class Gender(models.TextChoices):
        MALE = "MALE", "Male"
        FEMALE = "FEMALE", "Female"

    class ApplicationStatus(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        SUBMITTED = "SUBMITTED", "Submitted"
        UNDER_REVIEW = "UNDER_REVIEW", "Under Review"
        INFO_REQUIRED = "INFO_REQUIRED", "Additional Information Required"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        SUSPENDED = "SUSPENDED", "Suspended"

    membership = models.OneToOneField(
        ProviderMembership,
        on_delete=models.CASCADE,
        related_name="teacher_profile",
    )
    legal_name = models.CharField(max_length=140, blank=True)
    display_name = models.CharField(max_length=140)
    headline = models.CharField(max_length=180, blank=True)
    bio = models.TextField(blank=True)
    teaching_approach = models.TextField(blank=True)
    country = models.CharField(max_length=80, blank=True)
    timezone = models.CharField(max_length=64, default="UTC")
    phone_contact = models.CharField(max_length=40, blank=True)
    eligibility_country = models.CharField(max_length=80, blank=True)
    spoken_languages = models.JSONField(default=list, blank=True)
    specialisations = models.JSONField(default=list, blank=True)
    intended_age_groups = models.JSONField(default=list, blank=True)
    gender = models.CharField(max_length=12, choices=Gender.choices, blank=True)
    years_experience = models.PositiveSmallIntegerField(default=0)
    subjects = models.ManyToManyField(LearningCategory, related_name="teachers", blank=True)
    profile_photo = models.FileField(
        upload_to="learn/teachers/%Y/%m/%d",
        storage=get_media_storage,
        blank=True,
        null=True,
    )
    photo_url = models.CharField(max_length=255, blank=True)
    cancellation_policy = models.TextField(
        blank=True,
        default="Lessons may be cancelled or rescheduled prior to session start according to Link Learn policy.",
    )
    application_status = models.CharField(
        max_length=24,
        choices=ApplicationStatus.choices,
        default=ApplicationStatus.DRAFT,
    )
    application_reference = models.CharField(max_length=32, unique=True, null=True, blank=True)
    child_teaching_approved = models.BooleanField(default=False)
    terms_accepted_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    review_notes = models.TextField(blank=True)
    is_discoverable = models.BooleanField(default=False)
    rating_average = models.DecimalField(max_digits=3, decimal_places=2, null=True, blank=True)
    total_reviews = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-years_experience", "id"]

    @staticmethod
    def generate_reference() -> str:
        return f"LRN-{uuid.uuid4().hex[:8].upper()}"

    def clean(self):
        from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

        try:
            ZoneInfo(self.timezone or "UTC")
        except ZoneInfoNotFoundError as exc:
            raise ValidationError({"timezone": f"Invalid IANA timezone: {self.timezone}"}) from exc

    @property
    def user(self):
        return self.membership.user

    @property
    def user_id(self):
        return self.membership.user_id

    def __str__(self) -> str:
        return f"TeacherProfile<{self.display_name}>"


class TeacherQualification(models.Model):
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="qualifications",
    )
    title = models.CharField(max_length=160)
    institution = models.CharField(max_length=160, blank=True)
    specialisation = models.CharField(max_length=120, blank=True)
    year = models.PositiveSmallIntegerField(null=True, blank=True)
    supporting_document = models.ForeignKey(
        PrivateDocument,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="teacher_qualifications",
    )
    is_public_approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-year", "id"]

    def __str__(self) -> str:
        return f"{self.title} ({self.teacher_id})"


class LessonOffer(models.Model):
    class LearningLevel(models.TextChoices):
        BEGINNER = "BEGINNER", "Beginner"
        INTERMEDIATE = "INTERMEDIATE", "Intermediate"
        ADVANCED = "ADVANCED", "Advanced"
        ALL_LEVELS = "ALL_LEVELS", "All Levels"

    class AgeGroup(models.TextChoices):
        ADULTS = "ADULTS", "Adults"
        TEENS = "TEENS", "Teens"
        KIDS = "KIDS", "Kids"

    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="offers",
    )
    category = models.ForeignKey(
        LearningCategory,
        on_delete=models.PROTECT,
        related_name="offers",
    )
    title = models.CharField(max_length=140)
    specialisation = models.CharField(max_length=120, blank=True)
    description = models.TextField(blank=True)
    learning_objectives = models.TextField(blank=True)
    learning_level = models.CharField(
        max_length=20,
        choices=LearningLevel.choices,
        default=LearningLevel.ALL_LEVELS,
    )
    intended_age_group = models.CharField(
        max_length=20,
        choices=AgeGroup.choices,
        default=AgeGroup.ADULTS,
    )
    teaching_language = models.CharField(max_length=64, default="English")
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    price_usd = models.DecimalField(max_digits=10, decimal_places=2)
    regular_unit_price_usd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    is_trial = models.BooleanField(default=False)
    package_lessons_count = models.PositiveSmallIntegerField(null=True, blank=True)
    package_expiry_days = models.PositiveSmallIntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["price_usd", "id"]

    def clean(self):
        if self.price_usd is None:
            raise ValidationError("Offer price is required.")
        price = Decimal(str(self.price_usd))
        if self.is_trial:
            if price < Decimal("0.00"):
                raise ValidationError("Trial lesson price cannot be negative.")
        elif price <= Decimal("0.00"):
            raise ValidationError("Offer price must be positive.")

        if self.package_lessons_count is not None:
            if self.package_lessons_count < 2:
                raise ValidationError("Packages must contain at least 2 lessons.")
            if self.regular_unit_price_usd is not None:
                regular_total = Decimal(str(self.regular_unit_price_usd)) * Decimal(self.package_lessons_count)
                if price > regular_total:
                    raise ValidationError("Package price cannot exceed the combined regular lesson price.")

        if self.is_active and not self.is_archived:
            if (self.intended_age_group == self.AgeGroup.KIDS or self.category.slug == "kids-learning") and not self.teacher.child_teaching_approved:
                raise ValidationError("Child-specific offerings cannot be published without child safeguarding approval.")

    def __str__(self) -> str:
        return f"LessonOffer<{self.title}:{self.price_usd}>"


class TeacherAvailabilityRule(models.Model):
    DAY_CHOICES = [
        (0, "Monday"),
        (1, "Tuesday"),
        (2, "Wednesday"),
        (3, "Thursday"),
        (4, "Friday"),
        (5, "Saturday"),
        (6, "Sunday"),
    ]

    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="availability_rules",
    )
    day_of_week = models.PositiveSmallIntegerField(choices=DAY_CHOICES)
    start_time = models.TimeField()
    end_time = models.TimeField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["day_of_week", "start_time", "id"]

    def clean(self):
        if self.start_time >= self.end_time:
            raise ValidationError("Start time must be strictly before end time.")
        overlaps = TeacherAvailabilityRule.objects.filter(
            teacher=self.teacher,
            day_of_week=self.day_of_week,
            is_active=True,
            start_time__lt=self.end_time,
            end_time__gt=self.start_time,
        )
        if self.pk:
            overlaps = overlaps.exclude(pk=self.pk)
        if overlaps.exists():
            raise ValidationError("Availability window overlaps an existing active rule on the same day.")


class TeacherBlockedDate(models.Model):
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="blocked_dates",
    )
    date = models.DateField()
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    reason = models.CharField(max_length=140, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "start_time", "id"]

    def clean(self):
        if (self.start_time is None) != (self.end_time is None):
            raise ValidationError("Provide both start_time and end_time for partial-day blocks, or omit both for full-day blocks.")
        if self.start_time and self.end_time and self.start_time >= self.end_time:
            raise ValidationError("Blocked start_time must be before end_time.")


class TeacherApplicationAuditEvent(models.Model):
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="audit_events",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learn_application_audit_events",
    )
    from_status = models.CharField(max_length=24, blank=True)
    to_status = models.CharField(max_length=24)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


from .booking_models import (  # noqa: E402, F401
    ACTIVE_SLOT_HOLDING_STATUSES,
    BookingStatus,
    BookingStatusEvent,
    DeliveryStatus,
    DisputeStatus,
    FreeTrialEligibility,
    FreeTrialStatus,
    LearnPaymentStatus,
    LessonAttendanceEvidence,
    LessonBooking,
    LessonRescheduleRequest,
    RescheduleStatus,
    SettlementStatus,
)
from .package_models import (  # noqa: E402, F401
    PackageEntitlementLedger,
    PackageLedgerEntryType,
    PackagePaymentStatus,
    PackagePurchase,
    PackageStatus,
)
from .payment_models import (  # noqa: E402, F401
    LearnDispute,
    LearnPaymentTransaction,
)
from .meet_models import (  # noqa: E402, F401
    LessonMeeting,
    TeacherGoogleAuth,
)
from .phase54_models import (  # noqa: E402, F401
    LearnMessage,
    LearnReview,
    LearnerProfile,
)
from .learning_models import (  # noqa: E402, F401
    HomeworkAssignment,
    HomeworkSubmission,
    LearningGoal,
    LearningResource,
    LessonNote,
)
