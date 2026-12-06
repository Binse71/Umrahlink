import json
from decimal import Decimal
from typing import Optional

from rest_framework import serializers

from .models import (
    PLATFORM_FEE_RATE,
    PRICING_POLICY_V1_LEGACY,
    Booking,
    BookingStatusEvent,
    BookingUmrahBadalEvidence,
    PaymentWebhookEvent,
)

UMRAH_BADAL_REASON_CHOICES = ("SICK", "ELDERLY", "DECEASED")
UMRAH_BADAL_RELATIONSHIP_CHOICES = (
    "MOTHER",
    "FATHER",
    "HUSBAND",
    "WIFE",
    "SON",
    "DAUGHTER",
    "BROTHER",
    "SISTER",
    "GRANDFATHER",
    "GRANDMOTHER",
    "UNCLE",
    "AUNT",
    "OTHER",
)
UMRAH_BADAL_META_KEY = "umrah_badal_meta"


class BookingUmrahBadalEvidenceSerializer(serializers.ModelSerializer):
    video_url = serializers.SerializerMethodField()
    uploaded_by_name = serializers.CharField(source="uploaded_by.get_full_name", read_only=True)

    def get_video_url(self, obj):
        if getattr(obj, "video_deleted_at", None) or not obj.video_upload:
            return ""
        request = self.context.get("request")
        if request and not str(obj.video_upload.url).startswith(("http://", "https://")):
            return request.build_absolute_uri(obj.video_upload.url)
        return obj.video_upload.url

    class Meta:
        model = BookingUmrahBadalEvidence
        fields = (
            "id",
            "evidence_type",
            "video_upload",
            "video_url",
            "note",
            "uploaded_by",
            "uploaded_by_name",
            "customer_downloaded_at",
            "customer_download_confirmed",
            "customer_download_confirmed_at",
            "video_deleted_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "uploaded_by",
            "uploaded_by_name",
            "customer_downloaded_at",
            "customer_download_confirmed",
            "customer_download_confirmed_at",
            "video_deleted_at",
            "created_at",
            "updated_at",
        )


class BookingUmrahBadalEvidenceUploadSerializer(serializers.Serializer):
    evidence_type = serializers.ChoiceField(choices=BookingUmrahBadalEvidence.EvidenceType.choices)
    video_upload = serializers.FileField(required=True, allow_null=False)
    note = serializers.CharField(max_length=255, allow_blank=True, required=False)


class BookingSerializer(serializers.ModelSerializer):
    display_reference = serializers.CharField(source="public_reference", read_only=True)
    provider_name = serializers.CharField(source="provider.professional_name", read_only=True)
    provider_user_id = serializers.IntegerField(source="provider.user_id", read_only=True)
    service_title = serializers.CharField(source="service.title", read_only=True)
    service_currency = serializers.CharField(source="service.currency", read_only=True)
    customer_name = serializers.CharField(source="customer.get_full_name", read_only=True)
    availability_start_at = serializers.DateTimeField(source="availability_slot.start_at", read_only=True)
    availability_end_at = serializers.DateTimeField(source="availability_slot.end_at", read_only=True)
    platform_fee = serializers.SerializerMethodField()
    processing_fee_amount = serializers.SerializerMethodField()
    total_amount = serializers.SerializerMethodField()
    provider_net_amount = serializers.SerializerMethodField()
    provider_completion_confirmed = serializers.SerializerMethodField()
    customer_completion_confirmed = serializers.SerializerMethodField()
    ready_for_escrow_release = serializers.SerializerMethodField()
    service_type = serializers.CharField(source="service.service_type", read_only=True)
    umrah_badal_evidence = BookingUmrahBadalEvidenceSerializer(
        source="umrah_badal_evidence_items",
        many=True,
        read_only=True,
    )
    umrah_badal_evidence_complete = serializers.SerializerMethodField()
    settlement_closed = serializers.BooleanField(read_only=True)
    umrah_badal_reason = serializers.ChoiceField(
        choices=[(value, value.replace("_", " ").title()) for value in UMRAH_BADAL_REASON_CHOICES],
        required=False,
        allow_blank=True,
        write_only=True,
    )
    umrah_badal_for_name = serializers.CharField(max_length=255, required=False, allow_blank=True, write_only=True)
    umrah_badal_paid_by_name = serializers.CharField(max_length=255, required=False, allow_blank=True, write_only=True)
    umrah_badal_relationship = serializers.ChoiceField(
        choices=[(value, value.replace("_", " ").title()) for value in UMRAH_BADAL_RELATIONSHIP_CHOICES],
        required=False,
        allow_blank=True,
        write_only=True,
    )
    ziyarah_place = serializers.CharField(max_length=160, required=False, allow_blank=True)

    class Meta:
        model = Booking
        fields = (
            "id",
            "reference",
            "display_reference",
            "customer",
            "customer_name",
            "provider",
            "provider_user_id",
            "provider_name",
            "service",
            "service_type",
            "service_title",
            "service_currency",
            "availability_slot",
            "availability_start_at",
            "availability_end_at",
            "requested_language",
            "travel_date",
            "ziyarah_place",
            "notes",
            "umrah_badal_reason",
            "umrah_badal_for_name",
            "umrah_badal_paid_by_name",
            "umrah_badal_relationship",
            "status",
            "escrow_status",
            "pricing_policy_version",
            "subtotal_amount",
            "platform_fee",
            "processing_fee_amount",
            "total_amount",
            "provider_net_amount",
            "payment_reference",
            "cancellation_reason",
            "acceptance_deadline_at",
            "provider_completed_confirmed_at",
            "customer_completed_confirmed_at",
            "provider_completion_confirmed",
            "customer_completion_confirmed",
            "ready_for_escrow_release",
            "umrah_badal_evidence",
            "umrah_badal_evidence_complete",
            "settlement_closed",
            "completed_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "reference",
            "display_reference",
            "customer",
            "customer_name",
            "provider",
            "provider_name",
            "service_title",
            "status",
            "escrow_status",
            "pricing_policy_version",
            "subtotal_amount",
            "platform_fee",
            "processing_fee_amount",
            "total_amount",
            "provider_net_amount",
            "completed_at",
            "acceptance_deadline_at",
            "provider_completed_confirmed_at",
            "customer_completed_confirmed_at",
            "provider_completion_confirmed",
            "customer_completion_confirmed",
            "ready_for_escrow_release",
            "umrah_badal_evidence",
            "umrah_badal_evidence_complete",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        service = attrs.get("service")
        instance = getattr(self, "instance", None)
        if service is None and instance is not None:
            service = instance.service

        if not service:
            return attrs

        if service.service_type == "UMRAH_BADAL":
            existing_meta = self._extract_umrah_badal_meta(instance.notes if instance else "")
            required_fields = {
                "umrah_badal_reason": "Please select Umrah Badal reason (sick, elderly, or deceased).",
                "umrah_badal_for_name": "Please provide the name of the person Umrah Badal is for.",
                "umrah_badal_paid_by_name": "Please provide the payer full name.",
                "umrah_badal_relationship": "Please select your relationship to the beneficiary.",
            }
            errors = {}
            for field, message in required_fields.items():
                value = attrs.get(field)
                if value is None and instance is not None:
                    value = existing_meta.get(field, "")
                if not str(value or "").strip():
                    errors[field] = message
            if errors:
                raise serializers.ValidationError(errors)
        elif service.service_type == "ZIYARAH_GUIDE":
            ziyarah_place = attrs.get("ziyarah_place")
            if ziyarah_place is None and instance is not None:
                ziyarah_place = instance.ziyarah_place
            chosen_place = str(ziyarah_place or "").strip()
            if not chosen_place:
                raise serializers.ValidationError(
                    {"ziyarah_place": "Please select the ziyarah place for this booking."}
                )
            allowed_places = list(service.ziyarah_places or [])
            if chosen_place not in allowed_places:
                raise serializers.ValidationError(
                    {"ziyarah_place": "Selected place is not available for this provider listing."}
                )
            attrs["ziyarah_place"] = chosen_place

        return attrs

    def _extract_umrah_badal_meta(self, notes: Optional[str]) -> dict:
        if not notes:
            return {}
        try:
            payload = json.loads(notes)
        except (TypeError, ValueError):
            return {}
        if not isinstance(payload, dict):
            return {}
        meta = payload.get(UMRAH_BADAL_META_KEY)
        if isinstance(meta, dict):
            return meta
        return {}

    def _consume_umrah_badal_meta_input(self, validated_data: dict) -> dict:
        return {
            "umrah_badal_reason": str(validated_data.pop("umrah_badal_reason", "") or "").strip(),
            "umrah_badal_for_name": str(validated_data.pop("umrah_badal_for_name", "") or "").strip(),
            "umrah_badal_paid_by_name": str(validated_data.pop("umrah_badal_paid_by_name", "") or "").strip(),
            "umrah_badal_relationship": str(validated_data.pop("umrah_badal_relationship", "") or "").strip(),
        }

    def _write_umrah_badal_meta_to_notes(self, *, instance: Booking, meta: dict):
        existing = self._extract_umrah_badal_meta(instance.notes)
        merged = {
            "umrah_badal_reason": meta.get("umrah_badal_reason") or existing.get("umrah_badal_reason", ""),
            "umrah_badal_for_name": meta.get("umrah_badal_for_name") or existing.get("umrah_badal_for_name", ""),
            "umrah_badal_paid_by_name": meta.get("umrah_badal_paid_by_name") or existing.get("umrah_badal_paid_by_name", ""),
            "umrah_badal_relationship": meta.get("umrah_badal_relationship") or existing.get("umrah_badal_relationship", ""),
        }
        instance.notes = json.dumps({UMRAH_BADAL_META_KEY: merged}, ensure_ascii=True)
        instance.save(update_fields=["notes", "updated_at"])

    def create(self, validated_data):
        from django.conf import settings
        from .models import PRICING_POLICY_V3_FREE_DIRECT

        meta = self._consume_umrah_badal_meta_input(validated_data)
        if getattr(settings, "FREE_MARKETPLACE_DIRECT_PAYMENTS", True):
            validated_data.setdefault("pricing_policy_version", PRICING_POLICY_V3_FREE_DIRECT)
            validated_data.setdefault("escrow_status", Booking.EscrowStatus.DIRECT_ARRANGEMENT)
        instance = super().create(validated_data)
        if instance.is_umrah_badal_booking():
            self._write_umrah_badal_meta_to_notes(instance=instance, meta=meta)
        return instance

    def update(self, instance, validated_data):
        meta = self._consume_umrah_badal_meta_input(validated_data)
        instance = super().update(instance, validated_data)
        if instance.is_umrah_badal_booking() and any(meta.values()):
            self._write_umrah_badal_meta_to_notes(instance=instance, meta=meta)
        return instance

    def to_representation(self, instance):
        data = super().to_representation(instance)
        meta = self._extract_umrah_badal_meta(instance.notes)
        data["umrah_badal_reason"] = str(meta.get("umrah_badal_reason", "") or "")
        data["umrah_badal_for_name"] = str(meta.get("umrah_badal_for_name", "") or "")
        data["umrah_badal_paid_by_name"] = str(meta.get("umrah_badal_paid_by_name", "") or "")
        data["umrah_badal_relationship"] = str(meta.get("umrah_badal_relationship", "") or "")
        return data

    def _calculate_current_pricing(self, booking: Booking) -> tuple[Decimal, Decimal, Decimal]:
        try:
            subtotal = Decimal(str(booking.subtotal_amount or "0.00"))
        except Exception:
            subtotal = Decimal("0.00")
        try:
            processing_fee = Decimal(str(booking.processing_fee_amount or "0.00")).quantize(Decimal("0.01"))
        except Exception:
            processing_fee = Decimal("0.00")

        if booking.pricing_policy_version == "v3_free_direct":
            return Decimal("0.00"), Decimal("0.00"), subtotal.quantize(Decimal("0.01"))

        if booking.pricing_policy_version == PRICING_POLICY_V1_LEGACY:
            try:
                platform_fee = Decimal(str(booking.platform_fee or "0.00"))
            except Exception:
                platform_fee = Decimal("0.00")
            try:
                total_amount = Decimal(str(booking.total_amount or "0.00"))
            except Exception:
                total_amount = (subtotal + platform_fee).quantize(Decimal("0.01"))
            return platform_fee, processing_fee, total_amount

        if booking.escrow_status in {Booking.EscrowStatus.UNPAID, Booking.EscrowStatus.FAILED}:
            platform_fee = (subtotal * PLATFORM_FEE_RATE).quantize(Decimal("0.01"))
            total_amount = (subtotal + processing_fee).quantize(Decimal("0.01"))
            return platform_fee, processing_fee, total_amount

        try:
            platform_fee = Decimal(str(booking.platform_fee or "0.00"))
        except Exception:
            platform_fee = Decimal("0.00")
        try:
            total_amount = Decimal(str(booking.total_amount or "0.00"))
        except Exception:
            total_amount = (subtotal + processing_fee).quantize(Decimal("0.01"))
        return platform_fee, processing_fee, total_amount

    def get_platform_fee(self, booking: Booking) -> str:
        platform_fee, _, _ = self._calculate_current_pricing(booking)
        return f"{platform_fee:.2f}"

    def get_processing_fee_amount(self, booking: Booking) -> str:
        _, processing_fee, _ = self._calculate_current_pricing(booking)
        return f"{processing_fee:.2f}"

    def get_total_amount(self, booking: Booking) -> str:
        _, _, total_amount = self._calculate_current_pricing(booking)
        return f"{total_amount:.2f}"

    def get_provider_net_amount(self, booking: Booking) -> str:
        try:
            subtotal = Decimal(str(booking.subtotal_amount or "0.00"))
        except Exception:
            subtotal = Decimal("0.00")
        platform_fee, _, _ = self._calculate_current_pricing(booking)
        net = (subtotal - platform_fee).quantize(Decimal("0.01"))
        return f"{net:.2f}"

    def get_provider_completion_confirmed(self, booking: Booking) -> bool:
        return bool(booking.provider_completed_confirmed_at)

    def get_customer_completion_confirmed(self, booking: Booking) -> bool:
        return bool(booking.customer_completed_confirmed_at)

    def get_ready_for_escrow_release(self, booking: Booking) -> bool:
        return booking.has_both_completion_confirmations

    def get_umrah_badal_evidence_complete(self, booking: Booking) -> bool:
        return booking.has_required_umrah_badal_evidence()


class BookingStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Booking.Status.choices)
    note = serializers.CharField(max_length=255, allow_blank=True, required=False)


class BookingCancellationSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, allow_blank=True, required=False)


class BookingStatusEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookingStatusEvent
        fields = ("id", "from_status", "to_status", "note", "changed_by", "created_at")


class PaymentWebhookEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentWebhookEvent
        fields = (
            "id",
            "event_type",
            "external_reference",
            "payload",
            "processed",
            "received_at",
            "processed_at",
        )


class PaymentWebhookSerializer(serializers.Serializer):
    event_type = serializers.ChoiceField(choices=PaymentWebhookEvent.EventType.choices)
    booking_id = serializers.IntegerField(required=False)
    booking_reference = serializers.UUIDField(required=False)
    payment_reference = serializers.CharField(max_length=140, required=False, allow_blank=True)
    payload = serializers.JSONField(required=False)

    def validate(self, attrs):
        if "booking_id" not in attrs and "booking_reference" not in attrs:
            raise serializers.ValidationError("Provide booking_id or booking_reference.")
        return attrs
