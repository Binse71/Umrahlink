import uuid
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from accounts.models import ProviderProfile, User
from marketplace.models import Service
from umrah_link.storage import get_proof_storage

PLATFORM_FEE_RATE = Decimal("0.08")
LEGACY_PLATFORM_FEE_RATE = Decimal("0.04")
PRICING_POLICY_V1_LEGACY = "v1_legacy_4pct_split"
PRICING_POLICY_V2_PROVIDER_8PCT = "v2_8pct_provider_deducted"
PRICING_POLICY_V3_FREE_DIRECT = "v3_free_direct"
PROVIDER_ACCEPTANCE_WINDOW = timedelta(hours=24)
PUBLIC_REFERENCE_BASE = 71000


class Booking(models.Model):
    class Status(models.TextChoices):
        REQUESTED = "REQUESTED", "Requested"
        ACCEPTED = "ACCEPTED", "Accepted"
        REJECTED = "REJECTED", "Rejected"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    class EscrowStatus(models.TextChoices):
        UNPAID = "UNPAID", "Unpaid"
        PAID = "PAID", "Paid"
        HELD = "HELD", "Held"
        RELEASED = "RELEASED", "Released"
        FAILED = "FAILED", "Failed"
        REFUNDED = "REFUNDED", "Refunded"
        DIRECT_ARRANGEMENT = "DIRECT_ARRANGEMENT", "Direct Arrangement"


    reference = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bookings")
    provider = models.ForeignKey(ProviderProfile, on_delete=models.CASCADE, related_name="bookings")
    service = models.ForeignKey(Service, on_delete=models.PROTECT, related_name="bookings")
    availability_slot = models.ForeignKey(
        "marketplace.ProviderAvailability",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bookings",
    )
    requested_language = models.CharField(max_length=64, blank=True)
    travel_date = models.DateField(null=True, blank=True)
    ziyarah_place = models.CharField(max_length=160, blank=True)
    notes = models.TextField(blank=True)

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUESTED)
    escrow_status = models.CharField(max_length=20, choices=EscrowStatus.choices, default=EscrowStatus.UNPAID)

    pricing_policy_version = models.CharField(
        max_length=32,
        default=PRICING_POLICY_V2_PROVIDER_8PCT,
    )
    subtotal_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    platform_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    processing_fee_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    payment_reference = models.CharField(max_length=120, blank=True)
    cancellation_reason = models.TextField(blank=True)
    acceptance_deadline_at = models.DateTimeField(null=True, blank=True)
    provider_completed_confirmed_at = models.DateTimeField(null=True, blank=True)
    customer_completed_confirmed_at = models.DateTimeField(null=True, blank=True)
    cancelled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bookings_cancelled",
    )
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Booking<{self.reference}>"

    def clean(self):
        if self.customer.is_staff or self.customer.role == User.Role.ADMIN:
            raise ValidationError("Staff accounts cannot create customer bookings.")
        if self.provider.user.is_staff or self.provider.user.role == User.Role.ADMIN:
            raise ValidationError("Booking provider cannot be a staff account.")
        if self.customer_id and self.provider_id and self.customer_id == self.provider.user_id:
            raise ValidationError("You cannot book your own service.")
        if self.service.provider_id != self.provider_id:
            raise ValidationError("Booking service must belong to selected provider.")
        if self.availability_slot_id:
            if self.availability_slot.provider_id != self.provider_id:
                raise ValidationError("Availability slot provider must match booking provider.")
            if self.availability_slot.service_type != self.service.service_type:
                raise ValidationError("Availability slot service type must match booking service.")

    def save(self, *args, **kwargs):
        if self.service_id and not self.provider_id:
            self.provider = self.service.provider

        if self.availability_slot_id and not self.travel_date:
            self.travel_date = self.availability_slot.start_at.date()

        if not self.subtotal_amount or self.subtotal_amount == Decimal("0"):
            self.subtotal_amount = self.service.price_amount

        if not self.pricing_policy_version:
            self.pricing_policy_version = PRICING_POLICY_V2_PROVIDER_8PCT

        if self.pricing_policy_version == PRICING_POLICY_V3_FREE_DIRECT:
            self.platform_fee = Decimal("0.00")
            self.processing_fee_amount = Decimal("0.00")
            self.total_amount = Decimal(str(self.subtotal_amount or "0.00")).quantize(Decimal("0.01"))
            if self.escrow_status == self.EscrowStatus.UNPAID:
                self.escrow_status = self.EscrowStatus.DIRECT_ARRANGEMENT
        elif self.pricing_policy_version == PRICING_POLICY_V1_LEGACY:
            # Preserve historical v1 bookings without recalculating agreed totals or fees.
            if not self.platform_fee and self.subtotal_amount:
                self.platform_fee = (self.subtotal_amount * LEGACY_PLATFORM_FEE_RATE).quantize(Decimal("0.01"))
            if not self.total_amount and self.subtotal_amount:
                self.total_amount = (self.subtotal_amount + self.platform_fee).quantize(Decimal("0.01"))
        elif self.escrow_status in {self.EscrowStatus.UNPAID, self.EscrowStatus.FAILED}:
            self.platform_fee = (self.subtotal_amount * PLATFORM_FEE_RATE).quantize(Decimal("0.01"))
            self.processing_fee_amount = Decimal(str(self.processing_fee_amount or "0.00")).quantize(Decimal("0.01"))
            self.total_amount = (self.subtotal_amount + self.processing_fee_amount).quantize(Decimal("0.01"))
        else:
            if not self.platform_fee or self.platform_fee == Decimal("0"):
                self.platform_fee = (self.subtotal_amount * PLATFORM_FEE_RATE).quantize(Decimal("0.01"))
            if not self.total_amount or self.total_amount == Decimal("0"):
                self.processing_fee_amount = Decimal(str(self.processing_fee_amount or "0.00")).quantize(Decimal("0.01"))
                self.total_amount = (self.subtotal_amount + self.processing_fee_amount).quantize(Decimal("0.01"))

        if self.status == self.Status.COMPLETED and not self.completed_at:
            self.completed_at = timezone.now()

        if not self.pk and self.status == self.Status.REQUESTED and not self.acceptance_deadline_at:
            self.acceptance_deadline_at = timezone.now() + PROVIDER_ACCEPTANCE_WINDOW

        super().save(*args, **kwargs)

    @property
    def has_both_completion_confirmations(self) -> bool:
        return bool(self.provider_completed_confirmed_at and self.customer_completed_confirmed_at)

    def can_open_chat(self) -> bool:
        not_cancelled = self.status not in {
            self.Status.REJECTED,
            self.Status.CANCELLED,
        }
        if self.pricing_policy_version == PRICING_POLICY_V3_FREE_DIRECT:
            return self.status != self.Status.REQUESTED and not_cancelled
        valid_escrow = self.escrow_status in {
            self.EscrowStatus.PAID,
            self.EscrowStatus.HELD,
            self.EscrowStatus.RELEASED,
        }
        return valid_escrow and not_cancelled

    def reserve_availability_slot(self):
        if not self.availability_slot_id:
            return
        slot = self.availability_slot
        if slot.is_available and slot.booked_by_id in {None, self.id}:
            slot.is_available = False
            slot.booked_by = self
            slot.save(update_fields=["is_available", "booked_by", "updated_at"])

    def release_availability_slot(self):
        if not self.availability_slot_id:
            return
        slot = self.availability_slot
        if slot.booked_by_id == self.id:
            slot.is_available = True
            slot.booked_by = None
            slot.save(update_fields=["is_available", "booked_by", "updated_at"])

    def is_umrah_badal_booking(self) -> bool:
        return self.service.service_type == Service.ServiceType.UMRAH_BADAL

    @property
    def public_reference(self) -> str:
        prefix_by_service = {
            Service.ServiceType.UMRAH_BADAL: "UB",
            Service.ServiceType.ZIYARAH_GUIDE: "ZM",
            Service.ServiceType.UMRAH_ASSISTANT: "AS",
        }
        service_type = self.service.service_type if self.service_id else ""
        prefix = prefix_by_service.get(service_type, "BK")
        year = (self.created_at or timezone.now()).year
        sequence = PUBLIC_REFERENCE_BASE + int(self.id or 0)
        return f"{prefix}-{year}-{sequence:06d}"

    def has_required_umrah_badal_evidence(self) -> bool:
        if not self.is_umrah_badal_booking():
            return True
        required = {choice[0] for choice in BookingUmrahBadalEvidence.EvidenceType.choices}
        present = set(
            self.umrah_badal_evidence_items.values_list("evidence_type", flat=True)
        )
        return required.issubset(present)

    @property
    def settlement_closed(self) -> bool:
        if self.status != self.Status.COMPLETED:
            return False
        if self.escrow_status != self.EscrowStatus.RELEASED:
            return False
        payout = getattr(self, "payout_ledger", None)
        return bool(payout and payout.status == "PAID")


class BookingStatusEvent(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.CASCADE, related_name="status_events")
    from_status = models.CharField(max_length=20, choices=Booking.Status.choices)
    to_status = models.CharField(max_length=20, choices=Booking.Status.choices)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class PaymentWebhookEvent(models.Model):
    class EventType(models.TextChoices):
        PAYMENT_SUCCEEDED = "PAYMENT_SUCCEEDED", "Payment Succeeded"
        PAYMENT_FAILED = "PAYMENT_FAILED", "Payment Failed"
        PAYMENT_REFUNDED = "PAYMENT_REFUNDED", "Payment Refunded"

    booking = models.ForeignKey(Booking, on_delete=models.SET_NULL, null=True, blank=True, related_name="payment_events")
    stripe_event_id = models.CharField(max_length=140, unique=True, null=True, blank=True)
    external_reference = models.CharField(max_length=140, blank=True)
    event_type = models.CharField(max_length=30, choices=EventType.choices)
    payload = models.JSONField(default=dict, blank=True)
    processed = models.BooleanField(default=False)
    received_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-received_at"]


class BookingUmrahBadalEvidence(models.Model):
    class EvidenceType(models.TextChoices):
        MIQAT = "MIQAT", "Miqat"
        TAWAF = "TAWAF", "Tawaf"
        SAYII = "SAYII", "Sa'ii"
        CUTTING_HAIR = "CUTTING_HAIR", "Cutting Hair"

    booking = models.ForeignKey(Booking, on_delete=models.CASCADE, related_name="umrah_badal_evidence_items")
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="umrah_badal_evidence")
    evidence_type = models.CharField(max_length=20, choices=EvidenceType.choices)
    video_upload = models.FileField(
        upload_to="bookings/umrah_badal_evidence/%Y/%m/%d",
        storage=get_proof_storage,
        blank=True,
        null=True,
    )
    note = models.CharField(max_length=255, blank=True)
    customer_downloaded_at = models.DateTimeField(null=True, blank=True)
    customer_download_confirmed = models.BooleanField(default=False)
    customer_download_confirmed_at = models.DateTimeField(null=True, blank=True)
    video_deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["evidence_type", "-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["booking", "evidence_type"],
                name="unique_umrah_badal_evidence_per_booking_stage",
            )
        ]

    def __str__(self) -> str:
        return f"BookingUmrahBadalEvidence<{self.booking_id}:{self.evidence_type}>"
