import os
import uuid
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from accounts.models import User
from umrah_link.storage import get_private_storage


class Division(models.TextChoices):
    UMRAH = "UMRAH", "Umrah Services"
    LEARN = "LEARN", "Link Learn"
    REQUESTS = "REQUESTS", "Link Requests"


def private_document_upload_path(instance, filename: str) -> str:
    ext = os.path.splitext(filename or "")[1].lower()
    safe_ext = ext if ext in {".pdf", ".jpg", ".jpeg", ".png", ".webp", ".mp4", ".txt", ".docx"} else ".bin"
    return f"private_docs/{instance.division.lower()}/{instance.category.lower()}/{uuid.uuid4().hex}{safe_ext}"


class ProviderMembership(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PENDING = "PENDING", "Pending"
        UNDER_REVIEW = "UNDER_REVIEW", "Under Review"
        INFO_REQUIRED = "INFO_REQUIRED", "Additional Information Required"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        SUSPENDED = "SUSPENDED", "Suspended"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="division_memberships",
    )
    division = models.CharField(max_length=20, choices=Division.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verified_division_memberships",
    )
    rejection_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "division"],
                name="unique_provider_membership_per_division",
            )
        ]

    def clean(self):
        if self.user.is_staff or self.user.role == User.Role.ADMIN:
            raise ValidationError("Staff accounts cannot hold public division memberships.")

    @property
    def is_approved(self) -> bool:
        return self.status == self.Status.APPROVED

    def __str__(self) -> str:
        return f"ProviderMembership<{self.user_id}:{self.division}:{self.status}>"


class PrivateDocument(models.Model):
    class Category(models.TextChoices):
        VERIFICATION = "VERIFICATION", "Verification Document"
        BOOKING_EVIDENCE = "BOOKING_EVIDENCE", "Booking Evidence"
        DISPUTE_EVIDENCE = "DISPUTE_EVIDENCE", "Dispute Evidence"
        LESSON_MATERIAL = "LESSON_MATERIAL", "Lesson Material"
        PROJECT_DELIVERABLE = "PROJECT_DELIVERABLE", "Project Deliverable"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="private_documents",
    )
    division = models.CharField(max_length=20, choices=Division.choices, default=Division.UMRAH)
    category = models.CharField(max_length=32, choices=Category.choices)
    file = models.FileField(upload_to=private_document_upload_path, storage=get_private_storage)
    original_filename = models.CharField(max_length=255)
    content_type = models.CharField(max_length=120, blank=True)
    size_bytes = models.PositiveIntegerField(default=0)
    sha256_checksum = models.CharField(max_length=64, blank=True)
    allowed_users = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="shared_private_documents",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def can_user_access(self, user) -> bool:
        if not user or not user.is_authenticated:
            return False
        if user.is_staff or user.role == User.Role.ADMIN:
            return True
        if user.id == self.owner_id:
            return True
        return self.allowed_users.filter(id=user.id).exists()

    def __str__(self) -> str:
        return f"PrivateDocument<{self.id}:{self.category}>"


class DocumentAccessLog(models.Model):
    class Action(models.TextChoices):
        UPLOAD = "UPLOAD", "Upload"
        DOWNLOAD_URL = "DOWNLOAD_URL", "Signed URL Issued"
        DOWNLOAD = "DOWNLOAD", "Downloaded"

    document = models.ForeignKey(PrivateDocument, on_delete=models.CASCADE, related_name="access_logs")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    action = models.CharField(max_length=20, choices=Action.choices)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class VerificationSubmission(models.Model):
    membership = models.ForeignKey(
        ProviderMembership,
        on_delete=models.CASCADE,
        related_name="verifications",
    )
    document = models.ForeignKey(
        PrivateDocument,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verification_submissions",
    )
    status = models.CharField(
        max_length=20,
        choices=ProviderMembership.Status.choices,
        default=ProviderMembership.Status.PENDING,
    )
    notes = models.TextField(blank=True)
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_verifications",
    )
    review_notes = models.TextField(blank=True)
    decision_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class VerificationAuditEvent(models.Model):
    submission = models.ForeignKey(
        VerificationSubmission,
        on_delete=models.CASCADE,
        related_name="audit_events",
    )
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    from_status = models.CharField(max_length=20, choices=ProviderMembership.Status.choices)
    to_status = models.CharField(max_length=20, choices=ProviderMembership.Status.choices)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class LedgerEntryQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise ValidationError("LedgerEntry records are append-only and cannot be bulk-updated.")

    def delete(self):
        raise ValidationError("LedgerEntry records cannot be bulk-deleted.")


class LedgerEntryManager(models.Manager.from_queryset(LedgerEntryQuerySet)):
    pass


class LedgerEntry(models.Model):
    class EntryType(models.TextChoices):
        PAYMENT_RECEIPT = "PAYMENT_RECEIPT", "Payment Receipt"
        PLATFORM_COMMISSION = "PLATFORM_COMMISSION", "Platform Commission (8%)"
        PROVIDER_EARNING = "PROVIDER_EARNING", "Provider Earning"
        SETTLEMENT_RELEASE = "SETTLEMENT_RELEASE", "Settlement Release"
        REFUND = "REFUND", "Refund"
        ADJUSTMENT = "ADJUSTMENT", "Adjustment"
        DISPUTE_FREEZE = "DISPUTE_FREEZE", "Dispute Freeze"
        DISPUTE_UNFREEZE = "DISPUTE_UNFREEZE", "Dispute Unfreeze"
        WITHDRAWAL_RESERVE = "WITHDRAWAL_RESERVE", "Withdrawal Reserve"
        WITHDRAWAL_PAID = "WITHDRAWAL_PAID", "Withdrawal Paid"
        WITHDRAWAL_REVERSAL = "WITHDRAWAL_REVERSAL", "Withdrawal Reversal"

    class BalanceBucket(models.TextChoices):
        PENDING = "PENDING", "Pending"
        AVAILABLE = "AVAILABLE", "Available"
        RESERVED = "RESERVED", "Reserved"
        FROZEN = "FROZEN", "Frozen"
        REFUNDED = "REFUNDED", "Refunded"
        PAID = "PAID", "Paid"
        PLATFORM = "PLATFORM", "Platform"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="ledger_entries",
    )
    division = models.CharField(max_length=20, choices=Division.choices)
    order_reference = models.CharField(max_length=120, db_index=True)
    entry_type = models.CharField(max_length=32, choices=EntryType.choices)
    balance_bucket = models.CharField(max_length=20, choices=BalanceBucket.choices)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=8, default="USD")
    idempotency_key = models.CharField(max_length=160, unique=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = LedgerEntryManager()

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["provider", "division", "balance_bucket"]),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("LedgerEntry records are append-only and immutable.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValidationError("LedgerEntry records cannot be deleted.")


class WithdrawalRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        PAID = "PAID", "Paid"
        REJECTED = "REJECTED", "Rejected"
        FAILED = "FAILED", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="withdrawal_requests",
    )
    division = models.CharField(max_length=20, choices=Division.choices)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=8, default="USD")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    idempotency_key = models.CharField(max_length=160, unique=True)
    payout_method = models.CharField(max_length=32, blank=True)
    payout_country = models.CharField(max_length=80, blank=True)
    payout_destination_snapshot = models.JSONField(default=dict, blank=True)
    payout_reference = models.CharField(max_length=140, blank=True)
    payment_evidence_note = models.TextField(blank=True)
    external_provider = models.CharField(max_length=80, blank=True)
    transferred_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    destination_currency = models.CharField(max_length=8, blank=True)
    exchange_rate = models.DecimalField(max_digits=14, decimal_places=6, null=True, blank=True)
    transfer_fee = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    stripe_transfer_id = models.CharField(max_length=120, blank=True)
    stripe_transfer_status = models.CharField(max_length=30, blank=True)
    stripe_payout_status = models.CharField(max_length=30, blank=True)
    admin_note = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_withdrawals",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def clean(self):
        if self.amount is None or Decimal(str(self.amount)) <= Decimal("0.00"):
            raise ValidationError("Withdrawal amount must be positive.")


class UserTwoFactorConfig(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="two_factor_config",
    )
    secret_key = models.CharField(max_length=64)
    is_enabled = models.BooleanField(default=False)
    is_mandatory = models.BooleanField(default=False)
    verified_at = models.DateTimeField(null=True, blank=True)
    last_verified_step = models.BigIntegerField(null=True, blank=True)
    recovery_codes_hashes = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class SecurityAuditEvent(models.Model):
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="security_audit_events",
    )
    action = models.CharField(max_length=80, db_index=True)
    target_type = models.CharField(max_length=64, blank=True)
    target_id = models.CharField(max_length=64, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class PlatformContribution(models.Model):
    class ContributionType(models.TextChoices):
        ONE_TIME = "ONE_TIME", "One-time"
        MONTHLY = "MONTHLY", "Monthly"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"
        FAILED = "FAILED", "Failed"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="platform_contributions",
    )
    contributor_email = models.EmailField(blank=True)
    contribution_type = models.CharField(
        max_length=16,
        choices=ContributionType.choices,
        default=ContributionType.ONE_TIME,
    )
    amount_usd = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING, db_index=True)
    stripe_session_id = models.CharField(max_length=140, blank=True, db_index=True)
    stripe_payment_intent_id = models.CharField(max_length=140, blank=True)
    stripe_subscription_id = models.CharField(max_length=140, blank=True)
    idempotency_key = models.CharField(max_length=140, unique=True)
    public_consent = models.BooleanField(default=False)
    note = models.CharField(max_length=240, blank=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def clean(self):
        if self.amount_usd is None or Decimal(str(self.amount_usd)) < Decimal("1.00"):
            raise ValidationError("Contribution amount must be at least $1.00 USD.")

    objects = LedgerEntryManager()

    class Meta:
        ordering = ["-created_at"]
