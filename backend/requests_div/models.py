from decimal import Decimal
import uuid

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q

from core.models import PrivateDocument, ProviderMembership


class RequestCategory(models.Model):
    slug = models.SlugField(max_length=64, unique=True)
    name_en = models.CharField(max_length=80)
    name_ar = models.CharField(max_length=80)
    description_en = models.CharField(max_length=240, blank=True, default="")
    description_ar = models.CharField(max_length=240, blank=True, default="")
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "id"]
        verbose_name_plural = "Request categories"

    def __str__(self) -> str:
        return self.name_en


class ProfessionalProfile(models.Model):
    class ProviderType(models.TextChoices):
        INDIVIDUAL = "INDIVIDUAL", "Individual Professional"
        BUSINESS = "BUSINESS", "Verified Business"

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
        related_name="professional_profile",
    )
    provider_type = models.CharField(
        max_length=16,
        choices=ProviderType.choices,
        default=ProviderType.INDIVIDUAL,
    )
    display_name = models.CharField(max_length=140)
    business_name = models.CharField(max_length=160, blank=True, default="")
    business_registration_number = models.CharField(max_length=80, blank=True, default="")
    headline = models.CharField(max_length=180, blank=True, default="")
    bio = models.TextField(blank=True, default="")
    country = models.CharField(max_length=80, blank=True, default="")
    languages = models.JSONField(default=list, blank=True)
    skills = models.JSONField(default=list, blank=True)
    years_experience = models.PositiveSmallIntegerField(default=0)
    supports_remote = models.BooleanField(default=True)
    supports_onsite_saudi = models.BooleanField(default=False)
    portfolio_images = models.JSONField(default=list, blank=True)
    categories = models.ManyToManyField(RequestCategory, related_name="professionals", blank=True)

    application_status = models.CharField(
        max_length=24,
        choices=ApplicationStatus.choices,
        default=ApplicationStatus.DRAFT,
    )
    application_reference = models.CharField(max_length=32, unique=True, null=True, blank=True)
    is_discoverable = models.BooleanField(default=False)
    rating_average = models.DecimalField(max_digits=3, decimal_places=2, null=True, blank=True)
    total_reviews = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-years_experience", "id"]

    @property
    def user(self):
        return self.membership.user

    @property
    def user_id(self):
        return self.membership.user_id

    @staticmethod
    def generate_reference() -> str:
        return f"REQ-{uuid.uuid4().hex[:8].upper()}"

    def __str__(self) -> str:
        return f"ProfessionalProfile<{self.display_name}>"


class RequestService(models.Model):
    provider = models.ForeignKey(
        ProfessionalProfile,
        on_delete=models.CASCADE,
        related_name="services",
    )
    category = models.ForeignKey(
        RequestCategory,
        on_delete=models.PROTECT,
        related_name="services",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True, default="")
    base_price_usd = models.DecimalField(max_digits=10, decimal_places=2)
    delivery_days = models.PositiveSmallIntegerField(default=7)
    included_revisions = models.PositiveSmallIntegerField(default=2)
    supports_onsite_saudi = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class RequestPackage(models.Model):
    service = models.ForeignKey(
        RequestService,
        on_delete=models.CASCADE,
        related_name="packages",
    )
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True, default="")
    deliverables_summary = models.TextField(blank=True, default="")
    price_usd = models.DecimalField(max_digits=10, decimal_places=2)
    delivery_days = models.PositiveSmallIntegerField(default=7)
    included_revisions = models.PositiveSmallIntegerField(default=2)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["price_usd", "id"]


class QuotationRequest(models.Model):
    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        QUOTED = "QUOTED", "Quoted"
        DECLINED = "DECLINED", "Declined"
        EXPIRED = "EXPIRED", "Expired"
        CONVERTED = "CONVERTED", "Converted to Order"

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="request_quotations_sent",
    )
    provider = models.ForeignKey(
        ProfessionalProfile,
        on_delete=models.CASCADE,
        related_name="quotation_requests",
    )
    service = models.ForeignKey(
        RequestService,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="quotation_requests",
    )
    title = models.CharField(max_length=180)
    requirements = models.TextField()
    budget_hint_usd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    target_delivery_days = models.PositiveSmallIntegerField(default=14)
    is_onsite_saudi = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class QuotationOffer(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        ACCEPTED = "ACCEPTED", "Accepted"
        DECLINED = "DECLINED", "Declined"
        EXPIRED = "EXPIRED", "Expired"

    quotation_request = models.ForeignKey(
        QuotationRequest,
        on_delete=models.CASCADE,
        related_name="offers",
    )
    provider = models.ForeignKey(
        ProfessionalProfile,
        on_delete=models.CASCADE,
        related_name="quotation_offers",
    )
    scope_summary = models.TextField()
    deliverables = models.TextField()
    fixed_price_usd = models.DecimalField(max_digits=10, decimal_places=2)
    delivery_days = models.PositiveSmallIntegerField()
    included_revisions = models.PositiveSmallIntegerField(default=2)
    expires_at = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class RequestOrder(models.Model):
    class OrderStatus(models.TextChoices):
        REQUESTED = "REQUESTED", "Requested"
        ACCEPTED_AWAITING_PAYMENT = "ACCEPTED_AWAITING_PAYMENT", "Accepted (Awaiting Payment)"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        DELIVERED = "DELIVERED", "Delivered (Awaiting Customer Approval)"
        REVISION_REQUESTED = "REVISION_REQUESTED", "Revision Requested"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"
        REJECTED = "REJECTED", "Rejected"
        EXPIRED = "EXPIRED", "Expired"
        DISPUTED = "DISPUTED", "Disputed"

    class PaymentStatus(models.TextChoices):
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

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="request_orders",
    )
    provider = models.ForeignKey(
        ProfessionalProfile,
        on_delete=models.CASCADE,
        related_name="orders",
    )
    service = models.ForeignKey(
        RequestService,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders",
    )
    package = models.ForeignKey(
        RequestPackage,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders",
    )
    quotation_offer = models.OneToOneField(
        QuotationOffer,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order",
    )
    order_status = models.CharField(
        max_length=32,
        choices=OrderStatus.choices,
        default=OrderStatus.REQUESTED,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=24,
        choices=PaymentStatus.choices,
        default=PaymentStatus.AWAITING_PAYMENT,
        db_index=True,
    )
    pricing_policy_version = models.CharField(
        max_length=32,
        default="v2_8pct_provider_deducted",
        db_index=True,
    )
    settlement_status = models.CharField(
        max_length=20,
        choices=SettlementStatus.choices,
        default=SettlementStatus.NONE,
        db_index=True,
    )
    title_snapshot = models.CharField(max_length=180)
    scope_snapshot = models.TextField()
    requirements_submitted = models.TextField(blank=True, default="")
    is_onsite_saudi = models.BooleanField(default=False)

    # Immutable fixed-price financial snapshot (8% provider-deducted commission)
    currency = models.CharField(max_length=3, default="USD")
    gross_amount_usd = models.DecimalField(max_digits=10, decimal_places=2)
    platform_fee_rate = models.DecimalField(max_digits=5, decimal_places=4, default=Decimal("0.0800"))
    platform_fee_usd = models.DecimalField(max_digits=10, decimal_places=2)
    provider_share_usd = models.DecimalField(max_digits=10, decimal_places=2)

    delivery_days = models.PositiveSmallIntegerField(default=7)
    included_revisions = models.PositiveSmallIntegerField(default=2)
    revisions_used = models.PositiveSmallIntegerField(default=0)

    acceptance_deadline_at = models.DateTimeField(null=True, blank=True)
    payment_deadline_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    delivery_due_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    settlement_eligible_at = models.DateTimeField(null=True, blank=True)
    intervention_eligible_at = models.DateTimeField(null=True, blank=True)

    stripe_session_id = models.CharField(max_length=160, blank=True, default="")
    idempotency_key = models.CharField(max_length=128, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["customer", "idempotency_key"],
                condition=Q(idempotency_key__isnull=False) & ~Q(idempotency_key=""),
                name="uniq_requests_order_customer_idempotency",
            ),
        ]


class OrderMilestone(models.Model):
    """Progress-tracking only; never milestone payments."""

    order = models.ForeignKey(RequestOrder, on_delete=models.CASCADE, related_name="milestones")
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True, default="")
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["sort_order", "id"]


class OrderDeliverable(models.Model):
    order = models.ForeignKey(RequestOrder, on_delete=models.CASCADE, related_name="deliverables")
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    version = models.PositiveSmallIntegerField(default=1)
    summary = models.TextField()
    attachment = models.ForeignKey(
        PrivateDocument,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="request_deliverables",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-version", "-id"]


class OrderRevision(models.Model):
    order = models.ForeignKey(RequestOrder, on_delete=models.CASCADE, related_name="revisions")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    reason = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class OrderInterventionRequest(models.Model):
    """Eligible 7 days after delivery without customer approval/revision; never auto-releases."""

    class Status(models.TextChoices):
        OPEN = "OPEN", "Open (Staff Review)"
        RESOLVED_RELEASE = "RESOLVED_RELEASE", "Resolved (Release to Provider)"
        RESOLVED_REFUND = "RESOLVED_REFUND", "Resolved (Refund to Customer)"
        DISMISSED = "DISMISSED", "Dismissed"

    order = models.OneToOneField(RequestOrder, on_delete=models.CASCADE, related_name="intervention_request")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    reason = models.TextField()
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.OPEN)
    staff_note = models.TextField(blank=True, default="")
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="request_interventions_resolved",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)


class RequestMessage(models.Model):
    order = models.ForeignKey(RequestOrder, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]


class RequestReview(models.Model):
    order = models.OneToOneField(RequestOrder, on_delete=models.CASCADE, related_name="review")
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    provider = models.ForeignKey(ProfessionalProfile, on_delete=models.CASCADE, related_name="reviews")
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
