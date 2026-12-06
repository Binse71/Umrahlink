from typing import Any, Optional
from decimal import Decimal
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.urls import reverse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.models import User
from core.models import SecurityAuditEvent
from core.storage import (
    ALLOWED_PROOF_VIDEO_EXTENSIONS,
    DEFAULT_SIGNED_URL_TTL_SECONDS,
    MAX_PROOF_VIDEO_BYTES,
    delete_storage_file_safely,
    generate_r2_presigned_get,
    generate_r2_presigned_put,
    safe_download_filename,
    validate_proof_video_upload,
    verify_r2_object_exists,
)
from disputes.models import Dispute
from notifications.services import notify_booking_participants
from payouts.services import sync_payout_ledger_for_booking

from .models import (
    PLATFORM_FEE_RATE,
    PRICING_POLICY_V1_LEGACY,
    Booking,
    BookingStatusEvent,
    BookingUmrahBadalEvidence,
    PaymentWebhookEvent,
)
from .permissions import IsBookingParticipantOrAdmin, IsCustomerUser
from .serializers import (
    BookingCancellationSerializer,
    BookingSerializer,
    BookingStatusEventSerializer,
    BookingStatusUpdateSerializer,
    BookingUmrahBadalEvidenceSerializer,
    BookingUmrahBadalEvidenceUploadSerializer,
    PaymentWebhookEventSerializer,
)
from .stripe_gateway import (
    StripeAPIError,
    StripeConfigurationError,
    StripeSignatureError,
    amount_to_minor_units,
    construct_event,
    create_refund,
    create_checkout_session,
    retrieve_checkout_session,
)

ALLOWED_PAYMENT_METHODS = {"CARD", "APPLE_PAY"}
AUTO_CANCELLATION_NOTE = "Provider did not accept within 24 hours."
AUTO_CANCELLATION_REFUND_PENDING_NOTE = "Auto-refund pending manual review."


def _attempt_auto_refund_for_booking(*, booking: Booking) -> tuple[bool, str, dict[str, Any], str]:
    payment_reference = str(booking.payment_reference or "").strip()
    if not payment_reference:
        return True, "", {"mode": "no-payment-reference"}, ""

    payment_intent = ""
    charge = ""
    context_payload: dict[str, Any] = {"payment_reference": payment_reference}

    if payment_reference.startswith("pi_"):
        payment_intent = payment_reference
    elif payment_reference.startswith("ch_"):
        charge = payment_reference
    else:
        session_payload = retrieve_checkout_session(session_id=payment_reference)
        context_payload["session"] = session_payload
        payment_intent = str(session_payload.get("payment_intent") or "").strip()
        if not payment_intent:
            return False, "", context_payload, "Stripe payment intent not found for checkout session."

    refund_payload = create_refund(
        payment_intent=payment_intent,
        charge=charge,
        reason="requested_by_customer",
    )
    external_reference = str(refund_payload.get("id") or payment_intent or charge or payment_reference)
    context_payload["refund"] = refund_payload
    return True, external_reference, context_payload, ""


def expire_requested_bookings(queryset=None):
    now = timezone.now()
    base_queryset = queryset if queryset is not None else Booking.objects.all()
    expired = (
        base_queryset.filter(
            status=Booking.Status.REQUESTED,
            acceptance_deadline_at__isnull=False,
            acceptance_deadline_at__lte=now,
        )
        .select_related("customer", "provider", "provider__user", "service")
    )

    for booking in expired:
        refund_succeeded = False
        refund_external_reference = ""
        refund_payload: dict[str, Any] = {}
        refund_error = ""

        if booking.escrow_status in {Booking.EscrowStatus.PAID, Booking.EscrowStatus.HELD}:
            (
                refund_succeeded,
                refund_external_reference,
                refund_payload,
                refund_error,
            ) = _attempt_auto_refund_for_booking(booking=booking)

            if refund_succeeded:
                PaymentWebhookEvent.objects.create(
                    booking=booking,
                    external_reference=refund_external_reference,
                    event_type=PaymentWebhookEvent.EventType.PAYMENT_REFUNDED,
                    payload=refund_payload,
                    processed=True,
                    processed_at=now,
                )

        update_fields = ["status", "cancellation_reason", "cancelled_by", "updated_at"]
        booking.status = Booking.Status.CANCELLED
        booking.cancellation_reason = AUTO_CANCELLATION_NOTE
        booking.cancelled_by = None
        if booking.acceptance_deadline_at is not None:
            booking.acceptance_deadline_at = None
            update_fields.append("acceptance_deadline_at")
        if booking.provider_completed_confirmed_at is not None:
            booking.provider_completed_confirmed_at = None
            update_fields.append("provider_completed_confirmed_at")
        if booking.customer_completed_confirmed_at is not None:
            booking.customer_completed_confirmed_at = None
            update_fields.append("customer_completed_confirmed_at")
        if booking.escrow_status in {Booking.EscrowStatus.PAID, Booking.EscrowStatus.HELD}:
            if refund_succeeded:
                booking.escrow_status = Booking.EscrowStatus.REFUNDED
                update_fields.append("escrow_status")
            else:
                booking.cancellation_reason = f"{AUTO_CANCELLATION_NOTE} {AUTO_CANCELLATION_REFUND_PENDING_NOTE}".strip()
        booking.save(update_fields=list(dict.fromkeys(update_fields)))
        booking.release_availability_slot()

        BookingStatusEvent.objects.create(
            booking=booking,
            from_status=Booking.Status.REQUESTED,
            to_status=Booking.Status.CANCELLED,
            changed_by=None,
            note=AUTO_CANCELLATION_NOTE,
        )
        if booking.escrow_status == Booking.EscrowStatus.REFUNDED:
            body = (
                f"Booking {booking.reference} was auto-cancelled because the provider did not accept in 24 hours. "
                "Your payment is being refunded automatically."
            )
        else:
            details = f" ({refund_error})" if refund_error else ""
            body = (
                f"Booking {booking.reference} was auto-cancelled because the provider did not accept in 24 hours. "
                f"Refund is pending manual review{details}."
            )
        notify_booking_participants(
            booking=booking,
            title="Booking auto-cancelled",
            body=body,
            actor=None,
            metadata={
                "booking_id": booking.id,
                "booking_reference": str(booking.reference),
                "auto_refund_attempted": booking.escrow_status in {Booking.EscrowStatus.REFUNDED, Booking.EscrowStatus.HELD},
                "auto_refund_succeeded": booking.escrow_status == Booking.EscrowStatus.REFUNDED,
                "auto_refund_error": refund_error,
            },
        )


def normalize_payment_method(value: Any) -> str:
    method = str(value or "CARD").strip().upper()
    if method not in ALLOWED_PAYMENT_METHODS:
        raise ValidationError(
            {
                "payment_method": (
                    "Invalid payment method. Use CARD or APPLE_PAY."
                )
            }
        )
    return method


def map_stripe_session_to_event(*, payment_status: str, session_status: str) -> Optional[str]:
    normalized_payment = payment_status.strip().upper()
    normalized_session = session_status.strip().upper()

    if normalized_payment in {"PAID", "NO_PAYMENT_REQUIRED"}:
        return PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED
    if normalized_session == "EXPIRED":
        return PaymentWebhookEvent.EventType.PAYMENT_FAILED
    return None


def map_stripe_webhook_type_to_event(event_type: str) -> Optional[str]:
    normalized = str(event_type or "").strip().lower()
    if normalized in {"checkout.session.completed", "checkout.session.async_payment_succeeded"}:
        return PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED
    if normalized in {"checkout.session.async_payment_failed", "payment_intent.payment_failed"}:
        return PaymentWebhookEvent.EventType.PAYMENT_FAILED
    if normalized in {"charge.refunded", "charge.refund.updated"}:
        return PaymentWebhookEvent.EventType.PAYMENT_REFUNDED
    return None


def resolve_booking_for_payment(*, booking_reference: str = "", external_reference: str = "") -> Optional[Booking]:
    booking = None
    if booking_reference:
        booking = Booking.objects.filter(reference=booking_reference).first()
    if not booking and external_reference:
        booking = Booking.objects.filter(payment_reference=external_reference).first()
    return booking


def resolve_booking_from_stripe_object(stripe_object: dict[str, Any]) -> Optional[Booking]:
    metadata = stripe_object.get("metadata") if isinstance(stripe_object.get("metadata"), dict) else {}
    booking_id = str(metadata.get("booking_id") or "").strip()
    if booking_id.isdigit():
        booking = Booking.objects.filter(id=int(booking_id)).first()
        if booking:
            return booking

    booking_reference = str(
        metadata.get("booking_reference")
        or stripe_object.get("client_reference_id")
        or ""
    ).strip()
    if booking_reference:
        booking = Booking.objects.filter(reference=booking_reference).first()
        if booking:
            return booking

    external_candidates = [
        stripe_object.get("id"),
        stripe_object.get("checkout_session"),
        stripe_object.get("payment_intent"),
        stripe_object.get("latest_charge"),
    ]
    for candidate in external_candidates:
        external_reference = str(candidate or "").strip()
        if not external_reference:
            continue
        booking = Booking.objects.filter(payment_reference=external_reference).first()
        if booking:
            return booking
    return None


def _verify_stripe_payment_matches_booking(
    *,
    booking: Booking,
    stripe_object: dict[str, Any],
    event_type: str,
    stripe_event_type: str = "",
) -> None:
    metadata = stripe_object.get("metadata") if isinstance(stripe_object.get("metadata"), dict) else {}

    meta_booking_id = str(metadata.get("booking_id") or "").strip()
    if meta_booking_id and meta_booking_id != str(booking.id):
        raise ValidationError("Stripe payment booking ID does not match booking.")

    meta_booking_ref = str(metadata.get("booking_reference") or "").strip()
    if meta_booking_ref and meta_booking_ref != str(booking.reference):
        raise ValidationError("Stripe payment booking reference does not match booking.")

    client_ref = str(stripe_object.get("client_reference_id") or "").strip()
    if client_ref and client_ref != str(booking.reference):
        raise ValidationError("Stripe payment client reference does not match booking.")

    if event_type == PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED:
        is_checkout_session = (
            stripe_object.get("object") == "checkout.session"
            or stripe_event_type.startswith("checkout.session.")
            or "payment_status" in stripe_object
        )
        if is_checkout_session:
            payment_status = str(stripe_object.get("payment_status") or "").strip().lower()
            expected_total = Decimal(str(booking.total_amount or "0.00"))
            if payment_status == "no_payment_required":
                if expected_total > Decimal("0.00"):
                    raise ValidationError("Stripe no_payment_required is invalid for a positive-value booking.")
            elif payment_status != "paid":
                raise ValidationError("Stripe checkout session payment is not completed.")

        expected_currency = str((booking.service.currency if booking.service_id else "USD") or "USD").strip().lower()
        received_currency = str(stripe_object.get("currency") or "").strip().lower()
        if received_currency and received_currency != expected_currency:
            raise ValidationError("Stripe payment currency does not match booking currency.")

        expected_minor = amount_to_minor_units(Decimal(str(booking.total_amount or "0.00")))
        raw_amount = stripe_object.get("amount_total")
        if raw_amount is None:
            raw_amount = stripe_object.get("amount_received")
        if raw_amount is None:
            raw_amount = stripe_object.get("amount")
        if raw_amount is not None:
            try:
                received_minor = int(raw_amount)
            except (TypeError, ValueError) as exc:
                raise ValidationError("Stripe payment amount is invalid.") from exc
            if received_minor != expected_minor:
                raise ValidationError("Stripe payment amount does not match booking total.")


def _defer_booking_notification(*, booking_id: int, title: str, body: str, actor_id=None) -> None:
    def _send():
        fresh_booking = Booking.objects.select_related("customer", "provider", "provider__user").filter(id=booking_id).first()
        if not fresh_booking:
            return
        actor = User.objects.filter(id=actor_id).first() if actor_id else None
        notify_booking_participants(booking=fresh_booking, title=title, body=body, actor=actor)

    transaction.on_commit(_send)


def apply_payment_event_to_booking(*, booking: Booking, event_type: str, payment_reference: str = "", actor=None):
    update_fields = ["updated_at"]
    actor_id = actor.id if actor else None

    if (
        payment_reference
        and event_type != PaymentWebhookEvent.EventType.PAYMENT_REFUNDED
        and booking.payment_reference != payment_reference
    ):
        booking.payment_reference = payment_reference
        update_fields.append("payment_reference")

    if event_type == PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED:
        if booking.escrow_status == Booking.EscrowStatus.REFUNDED:
            # Do not regress a refunded booking back to HELD on delayed payment events.
            booking.save(update_fields=list(dict.fromkeys(update_fields)))
            return
        if booking.status in {Booking.Status.CANCELLED, Booking.Status.REJECTED}:
            if booking.escrow_status != Booking.EscrowStatus.REFUNDED:
                booking.escrow_status = Booking.EscrowStatus.REFUNDED
                update_fields.append("escrow_status")
                _defer_booking_notification(
                    booking_id=booking.id,
                    title="Payment captured on closed booking",
                    body=f"Payment was received for closed booking {booking.reference} and marked for refund.",
                    actor_id=actor_id,
                )
            booking.save(update_fields=list(dict.fromkeys(update_fields)))
            return

        already_paid = booking.escrow_status in {
            Booking.EscrowStatus.HELD,
            Booking.EscrowStatus.RELEASED,
        }
        if not already_paid:
            booking.escrow_status = Booking.EscrowStatus.HELD
            update_fields.append("escrow_status")
        if booking.status == Booking.Status.REQUESTED and not booking.acceptance_deadline_at:
            booking.acceptance_deadline_at = timezone.now() + timedelta(hours=24)
            update_fields.append("acceptance_deadline_at")
        if not already_paid:
            _defer_booking_notification(
                booking_id=booking.id,
                title="Payment succeeded",
                body=f"Payment received for booking {booking.reference}.",
                actor_id=actor_id,
            )

    elif event_type == PaymentWebhookEvent.EventType.PAYMENT_FAILED:
        if booking.escrow_status not in {
            Booking.EscrowStatus.HELD,
            Booking.EscrowStatus.RELEASED,
            Booking.EscrowStatus.REFUNDED,
            Booking.EscrowStatus.FAILED,
        }:
            booking.escrow_status = Booking.EscrowStatus.FAILED
            update_fields.append("escrow_status")
            _defer_booking_notification(
                booking_id=booking.id,
                title="Payment failed",
                body=f"Payment failed for booking {booking.reference}.",
                actor_id=actor_id,
            )

    elif event_type == PaymentWebhookEvent.EventType.PAYMENT_REFUNDED:
        already_refunded = booking.escrow_status == Booking.EscrowStatus.REFUNDED
        if not already_refunded:
            booking.escrow_status = Booking.EscrowStatus.REFUNDED
            update_fields.append("escrow_status")
        if booking.status not in {Booking.Status.COMPLETED, Booking.Status.CANCELLED}:
            booking.status = Booking.Status.CANCELLED
            update_fields.append("status")
        if booking.acceptance_deadline_at is not None:
            booking.acceptance_deadline_at = None
            update_fields.append("acceptance_deadline_at")
        if booking.provider_completed_confirmed_at is not None:
            booking.provider_completed_confirmed_at = None
            update_fields.append("provider_completed_confirmed_at")
        if booking.customer_completed_confirmed_at is not None:
            booking.customer_completed_confirmed_at = None
            update_fields.append("customer_completed_confirmed_at")
        if booking.cancellation_reason != "Payment refunded":
            booking.cancellation_reason = "Payment refunded"
            update_fields.append("cancellation_reason")
        booking.release_availability_slot()
        if not already_refunded:
            _defer_booking_notification(
                booking_id=booking.id,
                title="Payment refunded",
                body=f"Payment refunded for booking {booking.reference}.",
                actor_id=actor_id,
            )

    booking.save(update_fields=list(dict.fromkeys(update_fields)))
    sync_payout_ledger_for_booking(booking=booking, actor=actor)


def process_stripe_session(*, session_id: str, booking_reference: str = "", actor=None):
    if not session_id:
        raise ValidationError("Stripe session id is required.")

    session_payload = retrieve_checkout_session(session_id=session_id)
    payment_status = str(session_payload.get("payment_status") or "").upper()
    session_status = str(session_payload.get("status") or "").upper()
    event_type = map_stripe_session_to_event(payment_status=payment_status, session_status=session_status)

    with transaction.atomic():
        booking = resolve_booking_for_payment(
            booking_reference=booking_reference,
            external_reference=session_id,
        )

        if not booking:
            booking = resolve_booking_from_stripe_object(session_payload)

        if booking:
            booking = Booking.objects.select_for_update().filter(id=booking.id).first()

        if booking and booking.payment_reference != session_id:
            booking.payment_reference = session_id
            booking.save(update_fields=["payment_reference", "updated_at"])

        if booking:
            expire_requested_bookings(Booking.objects.filter(id=booking.id))
            booking.refresh_from_db()

        if booking and event_type:
            _verify_stripe_payment_matches_booking(
                booking=booking,
                stripe_object=session_payload,
                event_type=event_type,
                stripe_event_type="checkout.session.completed",
            )
            event = PaymentWebhookEvent.objects.create(
                booking=booking,
                external_reference=session_id,
                event_type=event_type,
                payload=session_payload,
                processed=False,
            )
            apply_payment_event_to_booking(
                booking=booking,
                event_type=event_type,
                payment_reference=session_id,
                actor=actor,
            )
            event.processed = True
            event.processed_at = timezone.now()
            event.save(update_fields=["processed", "processed_at"])

    return {
        "booking": booking,
        "payment_status": payment_status or "UNKNOWN",
        "session_status": session_status or "UNKNOWN",
        "event_type": event_type,
        "payload": session_payload,
    }


class BookingViewSet(viewsets.ModelViewSet):
    serializer_class = BookingSerializer

    def get_permissions(self):
        if self.action == "create":
            return [IsAuthenticated(), IsCustomerUser()]
        return [IsAuthenticated()]

    def get_throttles(self):
        action = getattr(self, "action", "")
        if action == "stripe_initialize":
            self.throttle_classes = [ScopedRateThrottle]
            self.throttle_scope = "stripe_init"
        elif action == "stripe_verify":
            self.throttle_classes = [ScopedRateThrottle]
            self.throttle_scope = "stripe_verify"
        return super().get_throttles()

    def get_queryset(self):
        user = self.request.user
        queryset = Booking.objects.select_related(
            "customer",
            "provider",
            "provider__user",
            "service",
            "availability_slot",
            "payout_ledger",
        )

        scope = (self.request.query_params.get("scope") or "").strip().lower()
        if user.is_staff or user.role == User.Role.ADMIN:
            scoped_queryset = queryset
        elif scope == "provider":
            scoped_queryset = queryset.filter(provider__user=user)
        elif scope == "customer":
            scoped_queryset = queryset.filter(customer=user)
        else:
            scoped_queryset = queryset.filter(Q(customer=user) | Q(provider__user=user))

        expire_requested_bookings(scoped_queryset)
        return scoped_queryset

    def perform_create(self, serializer):
        service = serializer.validated_data["service"]
        availability_slot = serializer.validated_data.get("availability_slot")

        if service.provider.user_id == self.request.user.id:
            raise ValidationError("You cannot book your own service.")
        if not service.is_active:
            raise ValidationError("Service is inactive.")
        if service.provider.verification_status != service.provider.VerificationStatus.APPROVED:
            raise ValidationError("Provider is not approved.")
        if not service.provider.is_accepting_bookings:
            raise ValidationError("Provider is not accepting bookings right now.")
        if availability_slot:
            if availability_slot.provider_id != service.provider_id:
                raise ValidationError("Availability slot does not belong to this provider.")
            if availability_slot.service_type != service.service_type:
                raise ValidationError("Availability slot service type does not match selected service.")
            if not availability_slot.is_available:
                raise ValidationError("Availability slot is already booked.")
            if availability_slot.start_at.date() < timezone.now().date():
                raise ValidationError("Availability slot must be in the future.")

        booking = serializer.save(customer=self.request.user, provider=service.provider, notes="")
        booking.reserve_availability_slot()
        notify_booking_participants(
            booking=booking,
            title="Booking created",
            body=f"Booking {booking.reference} has been created. Provider must accept within 24 hours.",
            actor=self.request.user,
        )

    def _check_participant(self, booking):
        permission = IsBookingParticipantOrAdmin()
        if not permission.has_object_permission(self.request, self, booking):
            raise PermissionDenied(permission.message)

    @action(detail=True, methods=["get"])
    def events(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)
        events = booking.status_events.select_related("changed_by")
        return Response(BookingStatusEventSerializer(events, many=True).data)

    @action(detail=True, methods=["get"], url_path="payment-events")
    def payment_events(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)
        events = booking.payment_events.all()
        return Response(PaymentWebhookEventSerializer(events, many=True).data)

    @action(detail=True, methods=["post"])
    def update_status(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        if request.user.id != booking.provider.user_id and not (
            request.user.is_staff or request.user.role == User.Role.ADMIN
        ):
            raise PermissionDenied("Only the assigned provider can set operational booking statuses.")

        serializer = BookingStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data["status"]
        note = serializer.validated_data.get("note", "")
        current_status = booking.status

        transitions = {
            Booking.Status.REQUESTED: {Booking.Status.ACCEPTED, Booking.Status.REJECTED, Booking.Status.CANCELLED},
            Booking.Status.ACCEPTED: {Booking.Status.IN_PROGRESS, Booking.Status.CANCELLED},
            Booking.Status.IN_PROGRESS: {Booking.Status.CANCELLED},
            Booking.Status.REJECTED: set(),
            Booking.Status.COMPLETED: set(),
            Booking.Status.CANCELLED: set(),
        }

        if new_status not in transitions[current_status]:
            raise ValidationError(f"Invalid transition from {current_status} to {new_status}.")

        update_fields = ["status", "updated_at"]
        booking.status = new_status
        if new_status != Booking.Status.REQUESTED and booking.acceptance_deadline_at is not None:
            booking.acceptance_deadline_at = None
            update_fields.append("acceptance_deadline_at")
        if new_status in {Booking.Status.REJECTED, Booking.Status.CANCELLED}:
            if booking.escrow_status in {Booking.EscrowStatus.PAID, Booking.EscrowStatus.HELD}:
                booking.escrow_status = Booking.EscrowStatus.REFUNDED
                update_fields.append("escrow_status")
            if booking.provider_completed_confirmed_at is not None:
                booking.provider_completed_confirmed_at = None
                update_fields.append("provider_completed_confirmed_at")
            if booking.customer_completed_confirmed_at is not None:
                booking.customer_completed_confirmed_at = None
                update_fields.append("customer_completed_confirmed_at")
        booking.save(update_fields=list(dict.fromkeys(update_fields)))

        if new_status in {Booking.Status.REJECTED, Booking.Status.CANCELLED}:
            booking.release_availability_slot()
            if booking.pricing_policy_version != "v3_free_direct":
                sync_payout_ledger_for_booking(booking=booking, actor=request.user)
            if booking.is_umrah_badal_booking():
                self._purge_confirmed_proof_videos_for_booking(booking, actor=request.user)

        BookingStatusEvent.objects.create(
            booking=booking,
            from_status=current_status,
            to_status=new_status,
            changed_by=request.user,
            note=note,
        )

        notify_booking_participants(
            booking=booking,
            title="Booking status updated",
            body=f"Booking {booking.reference} status changed from {current_status} to {new_status}.",
            actor=request.user,
        )

        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        if booking.status in {Booking.Status.COMPLETED, Booking.Status.CANCELLED, Booking.Status.REJECTED}:
            raise ValidationError("Booking cannot be cancelled in its current state.")

        serializer = BookingCancellationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        reason = serializer.validated_data.get("reason", "")
        previous_status = booking.status

        booking.status = Booking.Status.CANCELLED
        booking.cancellation_reason = reason
        booking.cancelled_by = request.user
        booking.acceptance_deadline_at = None
        booking.provider_completed_confirmed_at = None
        booking.customer_completed_confirmed_at = None

        refund_note = ""
        if booking.escrow_status in {Booking.EscrowStatus.PAID, Booking.EscrowStatus.HELD}:
            ref = str(booking.payment_reference or "").strip()
            if ref.startswith(("cs_", "pi_", "ch_")):
                refund_ok, refund_ext, refund_payload, refund_err = _attempt_auto_refund_for_booking(booking=booking)
                if refund_ok:
                    booking.escrow_status = Booking.EscrowStatus.REFUNDED
                    PaymentWebhookEvent.objects.create(
                        booking=booking,
                        external_reference=refund_ext,
                        event_type=PaymentWebhookEvent.EventType.PAYMENT_REFUNDED,
                        payload=refund_payload,
                        processed=True,
                        processed_at=timezone.now(),
                    )
                else:
                    refund_note = f" [Gateway refund pending/manual review: {refund_err}]"
            else:
                booking.escrow_status = Booking.EscrowStatus.REFUNDED

        booking.save(
            update_fields=[
                "status",
                "cancellation_reason",
                "cancelled_by",
                "acceptance_deadline_at",
                "provider_completed_confirmed_at",
                "customer_completed_confirmed_at",
                "escrow_status",
                "updated_at",
            ]
        )
        sync_payout_ledger_for_booking(booking=booking, actor=request.user)
        booking.release_availability_slot()

        BookingStatusEvent.objects.create(
            booking=booking,
            from_status=previous_status,
            to_status=Booking.Status.CANCELLED,
            changed_by=request.user,
            note=(reason + refund_note).strip(),
        )

        notify_booking_participants(
            booking=booking,
            title="Booking cancelled",
            body=f"Booking {booking.reference} has been cancelled.",
            actor=request.user,
        )

        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"])
    def confirm_completion(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        is_provider = request.user.id == booking.provider.user_id
        is_customer = request.user.id == booking.customer_id
        if not (is_provider or is_customer):
            raise PermissionDenied("Only the booking customer or provider can confirm completion.")

        if booking.status in {Booking.Status.CANCELLED, Booking.Status.REJECTED}:
            raise ValidationError("Cannot confirm completion for cancelled or rejected bookings.")
        if booking.status == Booking.Status.REQUESTED:
            raise ValidationError("Provider must accept booking before completion confirmation.")
        is_direct = booking.pricing_policy_version == "v3_free_direct"
        if not is_direct and booking.escrow_status not in {
            Booking.EscrowStatus.PAID,
            Booking.EscrowStatus.HELD,
            Booking.EscrowStatus.RELEASED,
        }:
            raise ValidationError("Completion confirmation is available only after payment.")
        if booking.is_umrah_badal_booking() and not booking.has_required_umrah_badal_evidence():
            if is_provider:
                raise ValidationError(
                    "Upload all four Umrah Badal proof videos (Miqat, Tawaf, Sa'ii, Cutting Hair) before confirming completion."
                )
            if is_customer:
                raise ValidationError(
                    "Customer can confirm Umrah Badal completion only after provider uploads all four proof videos."
                )

        update_fields = ["updated_at"]
        now = timezone.now()

        if is_provider:
            if booking.provider_completed_confirmed_at:
                raise ValidationError("Provider has already confirmed completion.")
            booking.provider_completed_confirmed_at = now
            update_fields.append("provider_completed_confirmed_at")

        if is_customer:
            if booking.customer_completed_confirmed_at:
                raise ValidationError("Customer has already confirmed completion.")
            booking.customer_completed_confirmed_at = now
            update_fields.append("customer_completed_confirmed_at")

        completion_status_changed = False
        previous_status = booking.status
        if booking.has_both_completion_confirmations and booking.status != Booking.Status.COMPLETED:
            booking.status = Booking.Status.COMPLETED
            update_fields.append("status")
            if not booking.completed_at:
                booking.completed_at = now
                update_fields.append("completed_at")
            completion_status_changed = True

        booking.save(update_fields=list(dict.fromkeys(update_fields)))

        if completion_status_changed:
            BookingStatusEvent.objects.create(
                booking=booking,
                from_status=previous_status,
                to_status=Booking.Status.COMPLETED,
                changed_by=request.user,
                note="Completion confirmed by both provider and customer.",
            )
            notify_booking_participants(
                booking=booking,
                title="Booking completed",
                body=f"Booking {booking.reference} marked completed after both confirmations.",
                actor=request.user,
            )
            if booking.pricing_policy_version != "v3_free_direct":
                sync_payout_ledger_for_booking(booking=booking, actor=request.user)
            if booking.is_umrah_badal_booking():
                self._purge_confirmed_proof_videos_for_booking(booking, actor=request.user)
        else:
            notify_booking_participants(
                booking=booking,
                title="Completion confirmation received",
                body=f"A completion confirmation was recorded for booking {booking.reference}.",
                actor=request.user,
            )

        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def upload_umrah_badal_evidence(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        if not booking.is_umrah_badal_booking():
            raise ValidationError("This endpoint is only for Umrah Badal bookings.")
        if request.user.id != booking.provider.user_id:
            raise PermissionDenied("Only the assigned provider can upload Umrah Badal evidence.")
        if booking.status in {Booking.Status.CANCELLED, Booking.Status.REJECTED}:
            raise ValidationError("Cannot upload evidence for cancelled or rejected bookings.")

        serializer = BookingUmrahBadalEvidenceUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        evidence_type = serializer.validated_data["evidence_type"]
        video_file = serializer.validated_data["video_upload"]
        try:
            validate_proof_video_upload(video_file)
        except Exception as exc:
            raise ValidationError({"video_upload": str(exc)})

        existing_evidence = BookingUmrahBadalEvidence.objects.filter(
            booking=booking,
            evidence_type=evidence_type,
        ).first()
        if existing_evidence and existing_evidence.video_upload:
            delete_storage_file_safely(existing_evidence.video_upload)

        evidence, _ = BookingUmrahBadalEvidence.objects.update_or_create(
            booking=booking,
            evidence_type=evidence_type,
            defaults={
                "uploaded_by": request.user,
                "video_upload": video_file,
                "note": serializer.validated_data.get("note", ""),
                "video_deleted_at": None,
            },
        )

        notify_booking_participants(
            booking=booking,
            title="Umrah Badal evidence uploaded",
            body=f"{evidence_type.replace('_', ' ').title()} video evidence uploaded for booking {booking.reference}.",
            actor=request.user,
            metadata={"evidence_type": evidence_type, "booking_id": booking.id},
        )

        booking.refresh_from_db()
        return Response(
            {
                "evidence": BookingUmrahBadalEvidenceSerializer(evidence, context={"request": request}).data,
                "evidence_complete": booking.has_required_umrah_badal_evidence(),
                "required_types": [choice[0] for choice in BookingUmrahBadalEvidence.EvidenceType.choices],
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get"], url_path="umrah_badal_evidence_download_url")
    def umrah_badal_evidence_download_url(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        evidence_id = request.query_params.get("evidence_id")
        if not evidence_id:
            raise ValidationError({"evidence_id": "evidence_id is required."})
        evidence = BookingUmrahBadalEvidence.objects.filter(booking=booking, id=evidence_id).first()
        if not evidence:
            raise ValidationError({"evidence_id": "Evidence record not found for this booking."})
        if evidence.video_deleted_at or not evidence.video_upload:
            raise ValidationError("This proof video has already been deleted after customer download confirmation.")

        if request.user.id == booking.customer_id and not evidence.customer_downloaded_at:
            evidence.customer_downloaded_at = timezone.now()
            evidence.save(update_fields=["customer_downloaded_at", "updated_at"])

        if getattr(settings, "USE_R2_STORAGE", False):
            url = generate_r2_presigned_get(
                bucket_name=settings.R2_PROOF_BUCKET,
                key=evidence.video_upload.name,
                expires_in=DEFAULT_SIGNED_URL_TTL_SECONDS,
                download_filename=f"umrah-{booking.reference}-{evidence.evidence_type.lower()}.mp4",
            )
        else:
            url = request.build_absolute_uri(evidence.video_upload.url)
        return Response({"download_url": url, "expires_in_seconds": DEFAULT_SIGNED_URL_TTL_SECONDS})

    @staticmethod
    def _purge_confirmed_proof_videos_for_booking(booking, *, actor=None) -> tuple[int, bool]:
        has_open_dispute = Dispute.objects.filter(
            booking=booking,
            status__in=[Dispute.Status.OPEN, Dispute.Status.UNDER_REVIEW],
        ).exists()
        if booking.status != Booking.Status.COMPLETED or has_open_dispute:
            return 0, has_open_dispute
        evidence_items = list(booking.umrah_badal_evidence_items.all())
        if not evidence_items or not all(item.customer_download_confirmed for item in evidence_items):
            return 0, has_open_dispute
        now = timezone.now()
        deleted_count = 0
        for item in evidence_items:
            if item.video_deleted_at is None:
                delete_storage_file_safely(item.video_upload)
                item.video_upload = ""
                item.video_deleted_at = now
                item.save(update_fields=["video_upload", "video_deleted_at", "updated_at"])
                deleted_count += 1
        if deleted_count > 0:
            SecurityAuditEvent.objects.create(
                actor=actor,
                action="PROOF_VIDEOS_DELETED",
                target_type="booking",
                target_id=str(booking.id),
                metadata={"booking_reference": booking.reference, "deleted_count": deleted_count},
            )
        return deleted_count, has_open_dispute

    @action(detail=True, methods=["post"], url_path="umrah_badal_evidence_presign")
    def umrah_badal_evidence_presign(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)
        if not booking.is_umrah_badal_booking():
            raise ValidationError("This endpoint is only for Umrah Badal bookings.")
        if request.user.id != booking.provider.user_id:
            raise PermissionDenied("Only the assigned provider can upload Umrah Badal evidence.")
        if booking.status in {Booking.Status.CANCELLED, Booking.Status.REJECTED}:
            raise ValidationError("Cannot upload evidence for cancelled or rejected bookings.")

        if not getattr(settings, "USE_R2_STORAGE", False):
            return Response({"direct_upload_enabled": False})

        evidence_type = str(request.data.get("evidence_type") or "").strip().upper()
        if evidence_type not in BookingUmrahBadalEvidence.EvidenceType.values:
            raise ValidationError({"evidence_type": "Invalid evidence type."})

        filename = safe_download_filename(str(request.data.get("filename") or "proof.mp4"))
        import os
        ext = os.path.splitext(filename)[1].lower()
        if ext not in ALLOWED_PROOF_VIDEO_EXTENSIONS:
            raise ValidationError({"filename": "Unsupported video format. Allowed: MP4, MOV, WebM."})

        try:
            size_bytes = int(request.data.get("size_bytes") or 0)
        except (TypeError, ValueError):
            size_bytes = 0
        if size_bytes <= 0 or size_bytes > MAX_PROOF_VIDEO_BYTES:
            raise ValidationError({"size_bytes": "Proof video must be between 1 byte and 150 MB."})

        content_type = str(request.data.get("content_type") or "video/mp4").strip() or "video/mp4"
        import uuid
        today = timezone.now().strftime("%Y/%m/%d")
        key = f"bookings/umrah_badal_evidence/{today}/{booking.id}_{evidence_type.lower()}_{uuid.uuid4().hex[:12]}{ext}"
        upload_url = generate_r2_presigned_put(
            bucket_name=settings.R2_PROOF_BUCKET,
            key=key,
            content_type=content_type,
            expires_in=DEFAULT_SIGNED_URL_TTL_SECONDS,
        )
        return Response(
            {
                "direct_upload_enabled": True,
                "upload_url": upload_url,
                "key": key,
                "expires_in_seconds": DEFAULT_SIGNED_URL_TTL_SECONDS,
            }
        )

    @action(detail=True, methods=["post"], url_path="umrah_badal_evidence_register")
    def umrah_badal_evidence_register(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)
        if not booking.is_umrah_badal_booking():
            raise ValidationError("This endpoint is only for Umrah Badal bookings.")
        if request.user.id != booking.provider.user_id:
            raise PermissionDenied("Only the assigned provider can upload Umrah Badal evidence.")
        if not getattr(settings, "USE_R2_STORAGE", False):
            raise ValidationError("Direct R2 upload registration is only available when R2 storage is enabled.")

        evidence_type = str(request.data.get("evidence_type") or "").strip().upper()
        if evidence_type not in BookingUmrahBadalEvidence.EvidenceType.values:
            raise ValidationError({"evidence_type": "Invalid evidence type."})

        key = str(request.data.get("key") or "").strip()
        expected_prefix = f"bookings/umrah_badal_evidence/"
        if not key.startswith(expected_prefix) or f"/{booking.id}_{evidence_type.lower()}_" not in key:
            raise ValidationError({"key": "Invalid proof video storage key."})

        head = verify_r2_object_exists(bucket_name=settings.R2_PROOF_BUCKET, key=key)
        if not head or int(head.get("ContentLength", 0)) <= 0:
            raise ValidationError("Uploaded proof video object was not found in R2 storage.")
        if int(head.get("ContentLength", 0)) > MAX_PROOF_VIDEO_BYTES:
            raise ValidationError("Uploaded proof video exceeds maximum allowed size.")

        existing_evidence = BookingUmrahBadalEvidence.objects.filter(
            booking=booking,
            evidence_type=evidence_type,
        ).first()
        if existing_evidence and existing_evidence.video_upload and existing_evidence.video_upload.name != key:
            delete_storage_file_safely(existing_evidence.video_upload)

        evidence, _ = BookingUmrahBadalEvidence.objects.update_or_create(
            booking=booking,
            evidence_type=evidence_type,
            defaults={
                "uploaded_by": request.user,
                "video_upload": key,
                "note": str(request.data.get("note") or "")[:255],
                "video_deleted_at": None,
                "customer_download_confirmed": False,
                "customer_download_confirmed_at": None,
            },
        )
        notify_booking_participants(
            booking=booking,
            title="Umrah Badal evidence uploaded",
            body=f"{evidence_type.replace('_', ' ').title()} video evidence uploaded for booking {booking.reference}.",
            actor=request.user,
            metadata={"evidence_type": evidence_type, "booking_id": booking.id},
        )
        booking.refresh_from_db()
        return Response(
            {
                "evidence": BookingUmrahBadalEvidenceSerializer(evidence, context={"request": request}).data,
                "evidence_complete": booking.has_required_umrah_badal_evidence(),
                "required_types": [choice[0] for choice in BookingUmrahBadalEvidence.EvidenceType.choices],
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="confirm_umrah_badal_download")
    def confirm_umrah_badal_download(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        if request.user.id != booking.customer_id:
            raise PermissionDenied("Only the booking customer can confirm proof-video downloads.")
        if not booking.is_umrah_badal_booking():
            raise ValidationError("This endpoint is only for Umrah Badal bookings.")
        if not booking.has_required_umrah_badal_evidence():
            raise ValidationError("All 4 Umrah Badal proof videos must be uploaded before confirming downloads.")

        now = timezone.now()
        evidence_items = list(booking.umrah_badal_evidence_items.all())
        for item in evidence_items:
            if not item.customer_download_confirmed:
                item.customer_download_confirmed = True
                item.customer_download_confirmed_at = now
                if not item.customer_downloaded_at:
                    item.customer_downloaded_at = now
                item.save(update_fields=["customer_download_confirmed", "customer_download_confirmed_at", "customer_downloaded_at", "updated_at"])

        deleted_count, has_open_dispute = self._purge_confirmed_proof_videos_for_booking(booking, actor=request.user)

        return Response(
            {
                "booking_id": booking.id,
                "customer_download_confirmed": True,
                "has_open_dispute": has_open_dispute,
                "videos_deleted_count": deleted_count,
                "videos_preserved_for_dispute": has_open_dispute,
            }
        )

    @action(detail=True, methods=["post"])
    def release_escrow(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        if not (request.user.is_staff or request.user.role == User.Role.ADMIN):
            raise PermissionDenied("Only platform admins can release escrow manually.")

        if booking.status != Booking.Status.COMPLETED:
            raise ValidationError("Escrow can only be released after booking completion.")
        if not booking.has_both_completion_confirmations:
            raise ValidationError(
                "Escrow release requires both provider and customer completion confirmations."
            )
        if booking.escrow_status not in {Booking.EscrowStatus.PAID, Booking.EscrowStatus.HELD}:
            raise ValidationError("Booking is not in a releasable escrow state.")

        booking.escrow_status = Booking.EscrowStatus.RELEASED
        booking.save(update_fields=["escrow_status", "updated_at"])
        sync_payout_ledger_for_booking(booking=booking, actor=request.user)
        notify_booking_participants(
            booking=booking,
            title="Escrow released",
            body=f"Escrow for booking {booking.reference} was manually released by admin.",
            actor=request.user,
        )
        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"])
    def admin_refund(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        if not (request.user.is_staff or request.user.role == User.Role.ADMIN):
            raise PermissionDenied("Only platform admins can issue manual refunds.")

        previous_status = booking.status
        booking.escrow_status = Booking.EscrowStatus.REFUNDED
        if booking.status not in {Booking.Status.COMPLETED, Booking.Status.CANCELLED}:
            booking.status = Booking.Status.CANCELLED
        booking.acceptance_deadline_at = None
        booking.provider_completed_confirmed_at = None
        booking.customer_completed_confirmed_at = None
        booking.save(
            update_fields=[
                "escrow_status",
                "status",
                "acceptance_deadline_at",
                "provider_completed_confirmed_at",
                "customer_completed_confirmed_at",
                "updated_at",
            ]
        )
        sync_payout_ledger_for_booking(booking=booking, actor=request.user)
        booking.release_availability_slot()

        BookingStatusEvent.objects.create(
            booking=booking,
            from_status=previous_status,
            to_status=booking.status,
            changed_by=request.user,
            note="Manual admin refund",
        )

        notify_booking_participants(
            booking=booking,
            title="Refund issued",
            body=f"Admin issued a manual refund for booking {booking.reference}.",
            actor=request.user,
        )
        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"])
    def stripe_initialize(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        if request.user.id != booking.customer_id and not (request.user.is_staff or request.user.role == User.Role.ADMIN):
            raise PermissionDenied("Only the booking customer can initialize payment.")
        if booking.pricing_policy_version == "v3_free_direct" or booking.escrow_status == Booking.EscrowStatus.DIRECT_ARRANGEMENT:
            raise ValidationError(
                "Payments for new bookings are arranged directly between you and the provider. Umrah Link does not collect or hold service payments."
            )
        if booking.status in {Booking.Status.CANCELLED, Booking.Status.REJECTED, Booking.Status.COMPLETED}:
            raise ValidationError("Cannot initialize payment for this booking status.")
        if booking.escrow_status in {
            Booking.EscrowStatus.PAID,
            Booking.EscrowStatus.HELD,
            Booking.EscrowStatus.RELEASED,
        }:
            raise ValidationError("Booking is already paid.")

        if booking.pricing_policy_version != PRICING_POLICY_V1_LEGACY:
            try:
                subtotal_amount = Decimal(str(booking.subtotal_amount or "0.00"))
            except Exception:
                subtotal_amount = Decimal("0.00")
            try:
                processing_fee_amount = Decimal(str(booking.processing_fee_amount or "0.00")).quantize(Decimal("0.01"))
            except Exception:
                processing_fee_amount = Decimal("0.00")
            expected_platform_fee = (subtotal_amount * PLATFORM_FEE_RATE).quantize(Decimal("0.01"))
            expected_total_amount = (subtotal_amount + processing_fee_amount).quantize(Decimal("0.01"))
            if (
                booking.escrow_status in {Booking.EscrowStatus.UNPAID, Booking.EscrowStatus.FAILED}
                and (booking.platform_fee != expected_platform_fee or booking.total_amount != expected_total_amount)
            ):
                booking.platform_fee = expected_platform_fee
                booking.total_amount = expected_total_amount
                booking.save(update_fields=["platform_fee", "total_amount", "updated_at"])
        if booking.status == Booking.Status.REQUESTED and not booking.acceptance_deadline_at:
            booking.acceptance_deadline_at = timezone.now() + timedelta(hours=24)
            booking.save(update_fields=["acceptance_deadline_at", "updated_at"])

        payment_method = normalize_payment_method(request.data.get("payment_method"))
        base_return_url = str(
            request.data.get("callback_url")
            or settings.STRIPE_SUCCESS_URL
            or f"{settings.FRONTEND_BASE_URL.rstrip('/')}/bookings/{booking.id}"
        ).strip()
        if not base_return_url:
            base_return_url = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/bookings/{booking.id}"

        if "{CHECKOUT_SESSION_ID}" in base_return_url:
            success_url = base_return_url
        else:
            separator = "&" if "?" in base_return_url else "?"
            success_url = f"{base_return_url}{separator}session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = str(settings.STRIPE_CANCEL_URL or base_return_url)

        if not success_url.startswith("https://"):
            raise ValidationError("Stripe success URL must be a public HTTPS URL.")
        if not cancel_url.startswith("https://"):
            raise ValidationError("Stripe cancel URL must be a public HTTPS URL.")

        try:
            response = create_checkout_session(
                booking_id=booking.id,
                booking_reference=str(booking.reference),
                amount=booking.total_amount,
                currency=(booking.service.currency if booking.service_id else "USD") or "USD",
                description=f"Umrah Link booking {booking.reference} ({payment_method})",
                success_url=success_url,
                cancel_url=cancel_url,
                customer_email=booking.customer.email or "",
                payment_method=payment_method,
            )
        except StripeConfigurationError as exc:
            raise ValidationError(str(exc))
        except StripeAPIError as exc:
            raise ValidationError(f"Stripe initialize failed: {exc}")

        checkout_session_id = str(response.get("id") or "")
        redirect_url = str(response.get("url") or "")

        if not redirect_url:
            raise ValidationError("Stripe did not return a checkout URL.")

        if checkout_session_id and booking.payment_reference != checkout_session_id:
            booking.payment_reference = checkout_session_id
            booking.save(update_fields=["payment_reference", "updated_at"])

        webhook_url = settings.STRIPE_WEBHOOK_URL or request.build_absolute_uri(reverse("payment-webhook"))

        return Response(
            {
                "booking_id": booking.id,
                "merchant_reference": str(booking.reference),
                "order_tracking_id": checkout_session_id,
                "checkout_session_id": checkout_session_id,
                "redirect_url": redirect_url,
                "payment_method": payment_method,
                "provider": "STRIPE",
                "webhook_url": webhook_url,
            }
        )

    @action(detail=True, methods=["post"])
    def stripe_verify(self, request, pk=None):
        booking = self.get_object()
        self._check_participant(booking)

        session_id = str(
            request.data.get("checkout_session_id")
            or request.data.get("order_tracking_id")
            or booking.payment_reference
            or ""
        ).strip()
        booking_reference = str(
            request.data.get("booking_reference")
            or request.data.get("merchant_reference")
            or booking.reference
        ).strip()

        try:
            result = process_stripe_session(
                session_id=session_id,
                booking_reference=booking_reference,
                actor=request.user,
            )
        except StripeConfigurationError as exc:
            raise ValidationError(str(exc))
        except StripeAPIError as exc:
            raise ValidationError(f"Stripe verify failed: {exc}")

        resolved_booking = result["booking"]
        if resolved_booking and resolved_booking.id != booking.id:
            raise ValidationError("Payment reference does not match this booking.")

        booking.refresh_from_db()

        return Response(
            {
                "detail": "Payment verification completed.",
                "booking_id": booking.id,
                "merchant_reference": str(booking.reference),
                "order_tracking_id": session_id,
                "checkout_session_id": session_id,
                "payment_status": result["payment_status"],
                "session_status": result["session_status"],
                "event_type": result["event_type"] or "PENDING",
                "escrow_status": booking.escrow_status,
                "booking_status": booking.status,
                "provider": "STRIPE",
            }
        )

    # Backward-compatible aliases for older frontend bundles still calling Pesapal paths.
    @action(detail=True, methods=["post"])
    def pesapal_initialize(self, request, pk=None):  # pragma: no cover
        return self.stripe_initialize(request, pk=pk)

    @action(detail=True, methods=["post"])
    def pesapal_verify(self, request, pk=None):  # pragma: no cover
        return self.stripe_verify(request, pk=pk)


class PaymentWebhookView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "webhook"

    def get(self, request):
        return Response({"detail": "Stripe webhook endpoint. Send POST requests from Stripe."})

    def post(self, request):
        try:
            stripe_event = construct_event(
                payload=request.body,
                signature_header=request.headers.get("Stripe-Signature", ""),
            )
        except StripeSignatureError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except StripeConfigurationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        stripe_event_id = str(stripe_event.get("id") or "").strip()
        if not stripe_event_id:
            return Response({"detail": "Missing Stripe event id."}, status=status.HTTP_400_BAD_REQUEST)

        stripe_event_type = str(stripe_event.get("type") or "")
        mapped_event_type = map_stripe_webhook_type_to_event(stripe_event_type)
        if not mapped_event_type:
            return Response(
                {"detail": "Stripe event ignored.", "provider_event_type": stripe_event_type},
                status=status.HTTP_200_OK,
            )

        payload_data = stripe_event.get("data") if isinstance(stripe_event.get("data"), dict) else {}
        stripe_object = payload_data.get("object") if isinstance(payload_data.get("object"), dict) else {}
        metadata = stripe_object.get("metadata") if isinstance(stripe_object.get("metadata"), dict) else {}
        div_meta = str(metadata.get("division") or "").upper()
        if div_meta == "LEARN":
            from learn.payments_service import handle_learn_stripe_webhook_event

            return handle_learn_stripe_webhook_event(
                stripe_event=stripe_event,
                stripe_event_id=stripe_event_id,
                stripe_event_type=stripe_event_type,
                stripe_object=stripe_object,
                mapped_event_type=mapped_event_type,
            )
        if div_meta == "REQUESTS":
            from requests_div.services import handle_requests_stripe_webhook_event

            return handle_requests_stripe_webhook_event(
                stripe_event=stripe_event,
                stripe_event_id=stripe_event_id,
                stripe_object=stripe_object,
                mapped_event_type=mapped_event_type,
            )

        external_reference = str(
            stripe_object.get("id")
            or stripe_object.get("payment_intent")
            or stripe_event_id
            or ""
        ).strip()
        payment_reference = ""
        if stripe_event_type.startswith("checkout.session."):
            payment_reference = external_reference

        with transaction.atomic():
            existing_event = (
                PaymentWebhookEvent.objects.select_for_update()
                .filter(stripe_event_id=stripe_event_id)
                .first()
            )
            if existing_event and existing_event.processed:
                return Response(
                    {
                        "detail": "Duplicate Stripe event ignored.",
                        "duplicate": True,
                        "provider": "STRIPE",
                        "provider_event_type": stripe_event_type,
                        "event_type": mapped_event_type,
                        "booking_found": bool(existing_event.booking_id),
                    },
                    status=status.HTTP_200_OK,
                )

            booking = resolve_booking_from_stripe_object(stripe_object)
            if booking:
                booking = Booking.objects.select_for_update().filter(id=booking.id).first()
            if booking:
                expire_requested_bookings(Booking.objects.filter(id=booking.id))
                booking.refresh_from_db()

                try:
                    _verify_stripe_payment_matches_booking(
                        booking=booking,
                        stripe_object=stripe_object,
                        event_type=mapped_event_type,
                        stripe_event_type=stripe_event_type,
                    )
                except ValidationError as exc:
                    return Response(
                        {"detail": f"Payment verification mismatch: {exc}"},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            if existing_event is None:
                try:
                    event = PaymentWebhookEvent.objects.create(
                        booking=booking,
                        stripe_event_id=stripe_event_id,
                        external_reference=external_reference,
                        event_type=mapped_event_type,
                        payload=stripe_event,
                        processed=False,
                    )
                except IntegrityError:
                    return Response(
                        {
                            "detail": "Duplicate Stripe event ignored.",
                            "duplicate": True,
                            "provider": "STRIPE",
                            "provider_event_type": stripe_event_type,
                            "event_type": mapped_event_type,
                            "booking_found": bool(booking),
                        },
                        status=status.HTTP_200_OK,
                    )
            else:
                event = existing_event
                event.booking = booking
                event.external_reference = external_reference
                event.event_type = mapped_event_type
                event.payload = stripe_event
                event.save(update_fields=["booking", "external_reference", "event_type", "payload"])

            if booking:
                apply_payment_event_to_booking(
                    booking=booking,
                    event_type=mapped_event_type,
                    payment_reference=payment_reference,
                    actor=None,
                )

            event.processed = True
            event.processed_at = timezone.now()
            event.save(update_fields=["processed", "processed_at"])

        return Response(
            {
                "detail": "Stripe webhook processed.",
                "provider": "STRIPE",
                "provider_event_type": stripe_event_type,
                "event_type": mapped_event_type,
                "booking_found": bool(booking),
            },
            status=status.HTTP_200_OK,
        )
