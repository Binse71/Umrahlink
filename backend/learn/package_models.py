from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q

from .models import LessonOffer, TeacherProfile


class PackageStatus(models.TextChoices):
    PENDING_PAYMENT = "PENDING_PAYMENT", "Pending Payment"
    ACTIVE = "ACTIVE", "Active"
    COMPLETED = "COMPLETED", "Completed"
    CANCELLED = "CANCELLED", "Cancelled"
    REFUNDED = "REFUNDED", "Refunded"


class PackagePaymentStatus(models.TextChoices):
    DIRECT_PAYMENT = "DIRECT_PAYMENT", "Direct Payment"
    AWAITING_PAYMENT = "AWAITING_PAYMENT", "Awaiting Payment"
    PAID = "PAID", "Paid"
    PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED", "Partially Refunded"
    REFUNDED = "REFUNDED", "Refunded"
    FAILED = "FAILED", "Failed"


class PackageLedgerEntryType(models.TextChoices):
    PURCHASED = "PURCHASED", "Purchased"
    RESERVED = "RESERVED", "Reserved"
    RESTORED = "RESTORED", "Restored"
    REDEEMED = "REDEEMED", "Redeemed"
    REFUNDED = "REFUNDED", "Refunded"


class PackagePurchase(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learn_packages",
    )
    teacher = models.ForeignKey(
        TeacherProfile,
        on_delete=models.CASCADE,
        related_name="packages",
    )
    offer = models.ForeignKey(
        LessonOffer,
        on_delete=models.PROTECT,
        related_name="package_purchases",
    )
    status = models.CharField(
        max_length=24,
        choices=PackageStatus.choices,
        default=PackageStatus.PENDING_PAYMENT,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=24,
        choices=PackagePaymentStatus.choices,
        default=PackagePaymentStatus.AWAITING_PAYMENT,
        db_index=True,
    )
    pricing_policy_version = models.CharField(
        max_length=32,
        default="v2_8pct_provider_deducted",
        db_index=True,
    )
    total_lessons = models.PositiveSmallIntegerField()
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    currency = models.CharField(max_length=3, default="USD")

    # Immutable pricing snapshots (NO fixed expiration per LL-POL-007)
    original_package_price_usd = models.DecimalField(max_digits=10, decimal_places=2)
    original_standard_unit_price_usd = models.DecimalField(max_digits=10, decimal_places=2)
    per_lesson_value_usd = models.DecimalField(max_digits=10, decimal_places=2)
    final_lesson_adjustment_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    platform_fee_rate = models.DecimalField(max_digits=5, decimal_places=4, default=Decimal("0.0800"))
    prior_deductions_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    refunded_amount_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))

    offer_title_snapshot = models.CharField(max_length=180, blank=True, default="")
    idempotency_key = models.CharField(max_length=128, null=True, blank=True)
    purchased_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "idempotency_key"],
                condition=Q(idempotency_key__isnull=False) & ~Q(idempotency_key=""),
                name="uniq_learn_package_student_idempotency",
            ),
            models.CheckConstraint(
                check=Q(total_lessons__gte=2),
                name="chk_learn_package_min_lessons",
            ),
        ]

    def __str__(self):
        return f"PackagePurchase#{self.id} ({self.status}) {self.total_lessons} lessons"


class PackageEntitlementLedger(models.Model):
    package = models.ForeignKey(
        PackagePurchase,
        on_delete=models.CASCADE,
        related_name="entitlement_entries",
    )
    booking = models.ForeignKey(
        "learn.LessonBooking",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="package_ledger_entries",
    )
    entry_type = models.CharField(
        max_length=20,
        choices=PackageLedgerEntryType.choices,
        db_index=True,
    )
    delta_available = models.IntegerField(default=0)
    delta_reserved = models.IntegerField(default=0)
    delta_redeemed = models.IntegerField(default=0)
    delta_refunded = models.IntegerField(default=0)
    note = models.CharField(max_length=255, blank=True, default="")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learn_package_ledger_entries",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
