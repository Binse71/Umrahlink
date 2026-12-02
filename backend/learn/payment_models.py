from decimal import Decimal

from django.conf import settings
from django.db import models

from .booking_models import LessonBooking
from .package_models import PackagePurchase


class LearnPaymentTransaction(models.Model):
    class TargetType(models.TextChoices):
        BOOKING = "BOOKING", "Lesson Booking"
        PACKAGE = "PACKAGE", "Package Purchase"

    class Status(models.TextChoices):
        INITIATED = "INITIATED", "Initiated"
        SUCCEEDED = "SUCCEEDED", "Succeeded"
        FAILED = "FAILED", "Failed"
        REFUNDED = "REFUNDED", "Refunded"

    target_type = models.CharField(max_length=16, choices=TargetType.choices)
    booking = models.ForeignKey(
        LessonBooking,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="payment_transactions",
    )
    package = models.ForeignKey(
        PackagePurchase,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="payment_transactions",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_payment_transactions",
    )
    stripe_session_id = models.CharField(max_length=160, unique=True)
    stripe_payment_intent_id = models.CharField(max_length=160, blank=True, default="")
    amount_usd = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    processing_fee_model = models.CharField(max_length=16, default="MODEL_A")
    processing_fee_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.INITIATED, db_index=True)
    raw_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class LearnDispute(models.Model):
    booking = models.OneToOneField(
        LessonBooking,
        on_delete=models.CASCADE,
        related_name="learn_dispute",
    )
    opened_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_disputes_opened",
    )
    reason = models.TextField()
    resolution_note = models.TextField(blank=True, default="")
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learn_disputes_resolved",
    )
    refund_amount_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    opened_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-opened_at"]
