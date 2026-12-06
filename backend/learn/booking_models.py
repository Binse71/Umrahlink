from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q

from .models import LearningCategory, LessonOffer, TeacherProfile


class BookingStatus(models.TextChoices):
    REQUESTED = "REQUESTED", "Requested"
    ACCEPTED_AWAITING_PAYMENT = "ACCEPTED_AWAITING_PAYMENT", "Accepted (Awaiting Payment)"
    CONFIRMED = "CONFIRMED", "Confirmed"
    REJECTED = "REJECTED", "Rejected"
    EXPIRED = "EXPIRED", "Expired"
    CANCELLED = "CANCELLED", "Cancelled"
    COMPLETED = "COMPLETED", "Completed"


ACTIVE_SLOT_HOLDING_STATUSES = (
    BookingStatus.REQUESTED,
    BookingStatus.ACCEPTED_AWAITING_PAYMENT,
    BookingStatus.CONFIRMED,
)


class DeliveryStatus(models.TextChoices):
    NOT_STARTED = "NOT_STARTED", "Not Started"
    IN_PROGRESS = "IN_PROGRESS", "In Progress"
    COMPLETION_RECORDED = "COMPLETION_RECORDED", "Completion Recorded"
    DELIVERED = "DELIVERED", "Delivered"
    NO_SHOW_REPORTED = "NO_SHOW_REPORTED", "No-Show Reported"
    TECHNICAL_ISSUE = "TECHNICAL_ISSUE", "Technical Issue"
    UNDER_REVIEW = "UNDER_REVIEW", "Under Review"


class LearnPaymentStatus(models.TextChoices):
    NOT_REQUIRED = "NOT_REQUIRED", "Not Required"
    DIRECT_PAYMENT = "DIRECT_PAYMENT", "Direct Payment"
    AWAITING_PAYMENT = "AWAITING_PAYMENT", "Awaiting Payment"
    PAID = "PAID", "Paid"
    PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED", "Partially Refunded"
    REFUNDED = "REFUNDED", "Refunded"
    FAILED = "FAILED", "Failed"


class SettlementStatus(models.TextChoices):
    NONE = "NONE", "None"
    HELD = "HELD", "Held"
    RELEASED = "RELEASED", "Released"
    FROZEN = "FROZEN", "Frozen"
    REVERSED = "REVERSED", "Reversed"


class DisputeStatus(models.TextChoices):
    NONE = "NONE", "None"
    OPEN = "OPEN", "Open"
    RESOLVED_TEACHER = "RESOLVED_TEACHER", "Resolved (Teacher)"
    RESOLVED_STUDENT = "RESOLVED_STUDENT", "Resolved (Student)"
    SPLIT = "SPLIT", "Split"


class RescheduleStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    ACCEPTED = "ACCEPTED", "Accepted"
    REJECTED = "REJECTED", "Rejected"
    EXPIRED = "EXPIRED", "Expired"
    CANCELLED = "CANCELLED", "Cancelled"


class FreeTrialStatus(models.TextChoices):
    RESERVED = "RESERVED", "Reserved"
    CONSUMED = "CONSUMED", "Consumed"
    RESTORED = "RESTORED", "Restored"


class LessonBooking(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_bookings",
    )
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="lesson_bookings",
    )
    offer = models.ForeignKey(
        LessonOffer,
        on_delete=models.PROTECT,
        related_name="bookings",
    )
    category = models.ForeignKey(
        LearningCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bookings",
    )
    package_purchase = models.ForeignKey(
        "learn.PackagePurchase",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="bookings",
    )
    package_lesson_index = models.PositiveSmallIntegerField(null=True, blank=True)

    booking_status = models.CharField(
        max_length=32,
        choices=BookingStatus.choices,
        default=BookingStatus.REQUESTED,
        db_index=True,
    )
    delivery_status = models.CharField(
        max_length=32,
        choices=DeliveryStatus.choices,
        default=DeliveryStatus.NOT_STARTED,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=32,
        choices=LearnPaymentStatus.choices,
        default=LearnPaymentStatus.AWAITING_PAYMENT,
        db_index=True,
    )
    pricing_policy_version = models.CharField(
        max_length=32,
        default="v2_8pct_provider_deducted",
        db_index=True,
    )
    settlement_status = models.CharField(
        max_length=24,
        choices=SettlementStatus.choices,
        default=SettlementStatus.NONE,
        db_index=True,
    )
    dispute_status = models.CharField(
        max_length=24,
        choices=DisputeStatus.choices,
        default=DisputeStatus.NONE,
        db_index=True,
    )

    start_utc = models.DateTimeField(db_index=True)
    end_utc = models.DateTimeField(db_index=True)
    duration_minutes = models.PositiveSmallIntegerField()
    student_timezone = models.CharField(max_length=64, default="UTC")
    teacher_timezone = models.CharField(max_length=64, default="UTC")

    acceptance_deadline_at = models.DateTimeField(null=True, blank=True, db_index=True)
    payment_deadline_at = models.DateTimeField(null=True, blank=True, db_index=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    teacher_confirmed_at = models.DateTimeField(null=True, blank=True)
    settlement_eligible_at = models.DateTimeField(null=True, blank=True, db_index=True)
    dispute_window_ends_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    is_trial = models.BooleanField(default=False)
    is_child_learner = models.BooleanField(default=False)
    learner_display_name = models.CharField(max_length=120, blank=True, default="")
    learning_goal = models.TextField(blank=True, default="")
    cancellation_reason = models.TextField(blank=True, default="")
    cancelled_by_role = models.CharField(max_length=20, blank=True, default="")

    late_reschedule_cancellation_lock = models.BooleanField(default=False)
    reschedule_count = models.PositiveSmallIntegerField(default=0)

    # Immutable financial snapshots
    currency = models.CharField(max_length=3, default="USD")
    offer_title_snapshot = models.CharField(max_length=180, blank=True, default="")
    gross_amount_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    platform_fee_rate = models.DecimalField(max_digits=5, decimal_places=4, default=Decimal("0.0800"))
    platform_fee_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    teacher_share_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    processing_fee_model = models.CharField(max_length=16, default="MODEL_A")
    estimated_processing_fee_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    actual_processing_fee_usd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    refunded_amount_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))

    idempotency_key = models.CharField(max_length=128, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-start_utc", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "idempotency_key"],
                condition=Q(idempotency_key__isnull=False) & ~Q(idempotency_key=""),
                name="uniq_learn_booking_student_idempotency",
            ),
            models.CheckConstraint(
                check=Q(end_utc__gt=models.F("start_utc")),
                name="chk_learn_booking_end_after_start",
            ),
        ]
        indexes = [
            models.Index(fields=["teacher", "booking_status", "start_utc"]),
            models.Index(fields=["student", "booking_status", "start_utc"]),
        ]

    def __str__(self):
        return f"LessonBooking#{self.id} ({self.booking_status}) {self.start_utc}"


class BookingStatusEvent(models.Model):
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="status_events",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learn_booking_events",
    )
    actor_role = models.CharField(max_length=20, default="SYSTEM")
    from_booking_status = models.CharField(max_length=32, blank=True, default="")
    to_booking_status = models.CharField(max_length=32, blank=True, default="")
    from_delivery_status = models.CharField(max_length=32, blank=True, default="")
    to_delivery_status = models.CharField(max_length=32, blank=True, default="")
    reason = models.TextField(blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class LessonRescheduleRequest(models.Model):
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="reschedule_requests",
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_reschedule_requests",
    )
    requested_by_role = models.CharField(max_length=20)
    previous_start_utc = models.DateTimeField()
    previous_end_utc = models.DateTimeField()
    proposed_start_utc = models.DateTimeField()
    proposed_end_utc = models.DateTimeField()
    reason = models.TextField(blank=True, default="")
    is_late_request = models.BooleanField(default=False)
    preserves_cancellation_lock = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=RescheduleStatus.choices,
        default=RescheduleStatus.PENDING,
        db_index=True,
    )
    expires_at = models.DateTimeField()
    responded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learn_reschedule_responses",
    )
    responded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                check=Q(proposed_end_utc__gt=models.F("proposed_start_utc")),
                name="chk_learn_reschedule_end_after_start",
            ),
            models.UniqueConstraint(
                fields=["booking"],
                condition=Q(status=RescheduleStatus.PENDING),
                name="uniq_learn_pending_reschedule_per_booking",
            ),
        ]


class FreeTrialEligibility(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_trial_eligibilities",
    )
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="trial_eligibilities",
    )
    status = models.CharField(
        max_length=20,
        choices=FreeTrialStatus.choices,
        default=FreeTrialStatus.RESERVED,
    )
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="trial_eligibility_records",
    )
    reserved_at = models.DateTimeField(auto_now_add=True)
    consumed_at = models.DateTimeField(null=True, blank=True)
    restored_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["student", "teacher"],
                name="uniq_learn_free_trial_student_teacher",
            ),
        ]


class LessonAttendanceEvidence(models.Model):
    booking = models.OneToOneField(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="attendance_evidence",
    )
    teacher_checked_in_at = models.DateTimeField(null=True, blank=True)
    student_checked_in_at = models.DateTimeField(null=True, blank=True)
    teacher_join_clicked_at = models.DateTimeField(null=True, blank=True)
    student_join_clicked_at = models.DateTimeField(null=True, blank=True)
    teacher_confirmed_completion_at = models.DateTimeField(null=True, blank=True)
    no_show_reported_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learn_no_show_reports",
    )
    no_show_reported_role = models.CharField(max_length=20, blank=True, default="")
    no_show_reported_at = models.DateTimeField(null=True, blank=True)
    no_show_reason = models.TextField(blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
