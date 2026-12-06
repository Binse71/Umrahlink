from __future__ import annotations

from datetime import datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone as dj_timezone
from rest_framework import status
from rest_framework.response import Response

from bookings.models import PaymentWebhookEvent
from bookings.stripe_gateway import (
    StripeAPIError,
    amount_to_minor_units,
    create_checkout_session,
)
from core.finance import record_payment_receipt_and_earning, release_pending_to_available
from core.models import Division, PrivateDocument
from core.notifications import notify_division_event

from .models import (
    OrderDeliverable,
    OrderInterventionRequest,
    OrderRevision,
    ProfessionalProfile,
    QuotationOffer,
    QuotationRequest,
    RequestOrder,
    RequestPackage,
    RequestService,
)

RESPONSE_HOURS = 24
PAYMENT_HOURS = 24
SETTLEMENT_DAYS = 3
INTERVENTION_DAYS = 7


class RequestsError(Exception):
    status_code = 400


class RequestsValidationError(RequestsError):
    status_code = 400


class RequestsPermissionError(RequestsError):
    status_code = 403


class RequestsConflictError(RequestsError):
    status_code = 409


def _q(val: Decimal) -> Decimal:
    return Decimal(val).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _fee_rate() -> Decimal:
    return Decimal(str(getattr(settings, "LINK_LEARN_PLATFORM_FEE_RATE", "0.08")))


def create_direct_order(
    *,
    customer,
    service: RequestService,
    package: RequestPackage | None = None,
    requirements: str = "",
    is_onsite_saudi: bool = False,
    idempotency_key: str | None = None,
    now: datetime | None = None,
) -> RequestOrder:
    now = now or dj_timezone.now()
    provider = service.provider
    if provider.user_id == customer.id:
        raise RequestsValidationError("You cannot order your own service.")
    if provider.membership.status != "APPROVED":
        raise RequestsValidationError("This provider's Link Requests membership is not active.")
    if provider.application_status != ProfessionalProfile.ApplicationStatus.APPROVED or not provider.is_discoverable:
        raise RequestsValidationError("This provider is not currently accepting orders.")
    if not service.is_active or service.is_archived:
        raise RequestsValidationError("This service is no longer active.")
    if is_onsite_saudi and not service.supports_onsite_saudi:
        raise RequestsValidationError("This service does not support Saudi on-site delivery.")

    if idempotency_key:
        existing = RequestOrder.objects.filter(customer=customer, idempotency_key=idempotency_key).first()
        if existing:
            return existing

    if package is not None:
        if package.service_id != service.id or not package.is_active:
            raise RequestsValidationError("Invalid package selected for this service.")
        price = _q(package.price_usd)
        delivery_days = package.delivery_days
        revisions = package.included_revisions
        title = f"{service.title} — {package.name}"[:180]
        scope = package.deliverables_summary or package.description or service.description
    else:
        price = _q(service.base_price_usd)
        delivery_days = service.delivery_days
        revisions = service.included_revisions
        title = service.title[:180]
        scope = service.description

    direct_mode = bool(getattr(settings, "FREE_MARKETPLACE_DIRECT_PAYMENTS", True))
    rate = Decimal("0.0000") if direct_mode else _fee_rate()
    fee = Decimal("0.00") if direct_mode else _q(price * rate)
    share = price if direct_mode else _q(price - fee)

    try:
        order = RequestOrder.objects.create(
            customer=customer,
            provider=provider,
            service=service,
            package=package,
            order_status=RequestOrder.OrderStatus.REQUESTED,
            payment_status=(
                RequestOrder.PaymentStatus.DIRECT_PAYMENT
                if direct_mode
                else RequestOrder.PaymentStatus.AWAITING_PAYMENT
            ),
            pricing_policy_version="v3_free_direct" if direct_mode else "v2_8pct_provider_deducted",
            settlement_status=RequestOrder.SettlementStatus.NONE,
            title_snapshot=title,
            scope_snapshot=scope,
            requirements_submitted=requirements,
            is_onsite_saudi=is_onsite_saudi,
            currency="USD",
            gross_amount_usd=price,
            platform_fee_rate=rate,
            platform_fee_usd=fee,
            provider_share_usd=share,
            delivery_days=delivery_days,
            included_revisions=revisions,
            acceptance_deadline_at=now + timedelta(hours=RESPONSE_HOURS),
            idempotency_key=idempotency_key or None,
        )
    except IntegrityError as exc:
        if idempotency_key:
            existing = RequestOrder.objects.filter(customer=customer, idempotency_key=idempotency_key).first()
            if existing:
                return existing
        raise RequestsConflictError("Duplicate order request.") from exc

    notify_division_event(
        user=provider.user,
        division="REQUESTS",
        event_category="ORDER_REQUESTED",
        title="New Link Requests order",
        body=f"New fixed-price order request: {order.title_snapshot}",
        actor=customer,
        extra_metadata={"order_id": order.id},
    )
    return order


def provider_respond_order(
    *,
    order: RequestOrder,
    provider_user,
    accept: bool,
    now: datetime | None = None,
) -> RequestOrder:
    now = now or dj_timezone.now()
    if order.provider.user_id != provider_user.id:
        raise RequestsPermissionError("Only the assigned provider can respond to this order.")

    with transaction.atomic():
        locked = RequestOrder.objects.select_for_update().get(pk=order.pk)
        if locked.order_status != RequestOrder.OrderStatus.REQUESTED:
            raise RequestsConflictError(f"Order cannot be responded to in status {locked.order_status}.")
        if locked.acceptance_deadline_at and locked.acceptance_deadline_at <= now:
            locked.order_status = RequestOrder.OrderStatus.EXPIRED
            locked.save(update_fields=["order_status", "updated_at"])
            raise RequestsConflictError("Order acceptance deadline has expired.")

        if not accept:
            locked.order_status = RequestOrder.OrderStatus.REJECTED
            locked.save(update_fields=["order_status", "updated_at"])
            return locked

        if locked.pricing_policy_version == "v3_free_direct":
            locked.order_status = RequestOrder.OrderStatus.IN_PROGRESS
            locked.delivery_due_at = now + timedelta(days=locked.delivery_days)
            locked.save(update_fields=["order_status", "delivery_due_at", "updated_at"])
        else:
            locked.order_status = RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT
            locked.payment_deadline_at = now + timedelta(hours=PAYMENT_HOURS)
            locked.save(update_fields=["order_status", "payment_deadline_at", "updated_at"])
    return locked


def accept_quotation_offer(
    *,
    offer: QuotationOffer,
    customer,
    now: datetime | None = None,
) -> RequestOrder:
    now = now or dj_timezone.now()
    q_req = offer.quotation_request
    if q_req.customer_id != customer.id:
        raise RequestsPermissionError("Only the quotation requester can accept this offer.")
    if offer.provider.user_id == customer.id:
        raise RequestsError("You cannot accept your own quotation offer.", 400)

    with transaction.atomic():
        locked_offer = QuotationOffer.objects.select_for_update().get(pk=offer.pk)
        locked_req = QuotationRequest.objects.select_for_update().get(pk=q_req.pk)

        if locked_offer.status != QuotationOffer.Status.PENDING:
            raise RequestsConflictError(f"Quotation offer is already {locked_offer.status}.")
        if locked_offer.expires_at <= now:
            locked_offer.status = QuotationOffer.Status.EXPIRED
            locked_offer.save(update_fields=["status"])
            raise RequestsConflictError("Quotation offer has expired.")

        direct_mode = bool(getattr(settings, "FREE_MARKETPLACE_DIRECT_PAYMENTS", True))
        price = _q(locked_offer.fixed_price_usd)
        rate = Decimal("0.0000") if direct_mode else _fee_rate()
        fee = Decimal("0.00") if direct_mode else _q(price * rate)
        share = price if direct_mode else _q(price - fee)

        order = RequestOrder.objects.create(
            customer=customer,
            provider=locked_offer.provider,
            service=locked_req.service,
            quotation_offer=locked_offer,
            order_status=(
                RequestOrder.OrderStatus.IN_PROGRESS
                if direct_mode
                else RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT
            ),
            payment_status=(
                RequestOrder.PaymentStatus.DIRECT_PAYMENT
                if direct_mode
                else RequestOrder.PaymentStatus.AWAITING_PAYMENT
            ),
            pricing_policy_version="v3_free_direct" if direct_mode else "v2_8pct_provider_deducted",
            settlement_status=RequestOrder.SettlementStatus.NONE,
            title_snapshot=locked_req.title[:180],
            scope_snapshot=f"{locked_offer.scope_summary}\n\nDeliverables:\n{locked_offer.deliverables}",
            requirements_submitted=locked_req.requirements,
            is_onsite_saudi=locked_req.is_onsite_saudi,
            currency="USD",
            gross_amount_usd=price,
            platform_fee_rate=rate,
            platform_fee_usd=fee,
            provider_share_usd=share,
            delivery_days=locked_offer.delivery_days,
            included_revisions=locked_offer.included_revisions,
            delivery_due_at=(now + timedelta(days=locked_offer.delivery_days)) if direct_mode else None,
            payment_deadline_at=None if direct_mode else (now + timedelta(hours=PAYMENT_HOURS)),
        )
        locked_offer.status = QuotationOffer.Status.ACCEPTED
        locked_offer.save(update_fields=["status"])
        locked_req.status = QuotationRequest.Status.CONVERTED
        locked_req.save(update_fields=["status", "updated_at"])
    return order


def initiate_order_checkout(*, order: RequestOrder, customer, now: datetime | None = None) -> dict:
    now = now or dj_timezone.now()
    if order.customer_id != customer.id:
        raise RequestsPermissionError("Only the order customer can initiate payment.")
    if order.pricing_policy_version == "v3_free_direct" or order.payment_status == RequestOrder.PaymentStatus.DIRECT_PAYMENT:
        raise RequestsValidationError(
            "Payments for new Link Requests orders are arranged directly between customer and provider."
        )
    if order.order_status != RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT:
        raise RequestsConflictError(f"Order cannot be paid in status {order.order_status}.")
    if order.payment_deadline_at and order.payment_deadline_at <= now:
        raise RequestsConflictError("Payment deadline has expired for this order.")

    frontend_base = getattr(settings, "FRONTEND_BASE_URL", "http://localhost:3000").rstrip("/")
    success_url = f"{frontend_base}/requests/orders/{order.id}?payment=success&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{frontend_base}/requests/orders/{order.id}?payment=cancelled"
    ref = f"LRQ-ORD-{order.id}"

    try:
        session = create_checkout_session(
            booking_id=order.id,
            booking_reference=ref,
            amount=order.gross_amount_usd,
            currency=order.currency,
            description=f"Link Requests: {order.title_snapshot}",
            success_url=success_url,
            cancel_url=cancel_url,
            customer_email=customer.email or "",
            payment_method="CARD",
            extra_metadata={
                "division": "REQUESTS",
                "requests_order_id": str(order.id),
            },
        )
    except StripeAPIError as exc:
        raise RequestsError(f"Unable to start checkout: {exc}") from exc

    session_id = str(session.get("id") or "")
    order.stripe_session_id = session_id
    order.save(update_fields=["stripe_session_id", "updated_at"])
    return {
        "session_id": session_id,
        "checkout_url": session.get("url", ""),
        "order_id": order.id,
        "amount_usd": str(order.gross_amount_usd),
    }


def _confirm_order_payment_locked(*, order: RequestOrder, now: datetime | None = None) -> RequestOrder:
    now = now or dj_timezone.now()
    if order.payment_status == RequestOrder.PaymentStatus.PAID and order.order_status != RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT:
        return order
    if order.pricing_policy_version == "v3_free_direct" or order.payment_status == RequestOrder.PaymentStatus.DIRECT_PAYMENT:
        raise RequestsValidationError(
            "Payments for new Link Requests orders are arranged directly between customer and provider."
        )
    if order.order_status != RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT:
        raise RequestsConflictError(f"Order cannot be confirmed from status {order.order_status}.")

    order.order_status = RequestOrder.OrderStatus.IN_PROGRESS
    order.payment_status = RequestOrder.PaymentStatus.PAID
    order.paid_at = now
    order.delivery_due_at = now + timedelta(days=order.delivery_days)
    order.save(update_fields=["order_status", "payment_status", "paid_at", "delivery_due_at", "updated_at"])

    record_payment_receipt_and_earning(
        provider=order.provider.user,
        division=Division.REQUESTS,
        order_reference=f"LRQ-ORD-{order.id}",
        service_price=order.gross_amount_usd,
        currency=order.currency,
        idempotency_prefix=f"requests-order-{order.id}",
    )
    notify_division_event(
        user=order.provider.user,
        division="REQUESTS",
        event_category="ORDER_PAID",
        title="Order paid — workspace open",
        body=f"Payment confirmed for {order.title_snapshot}. You may begin work.",
        actor=order.customer,
        extra_metadata={"order_id": order.id},
    )
    return order


def handle_requests_stripe_webhook_event(
    *,
    stripe_event: dict,
    stripe_event_id: str,
    stripe_object: dict,
    mapped_event_type: str,
) -> Response:
    metadata = stripe_object.get("metadata") if isinstance(stripe_object.get("metadata"), dict) else {}
    external_reference = str(
        stripe_object.get("id") or stripe_object.get("payment_intent") or stripe_event_id
    ).strip()

    with transaction.atomic():
        existing = (
            PaymentWebhookEvent.objects.select_for_update()
            .filter(stripe_event_id=stripe_event_id)
            .first()
        )
        if existing and existing.processed:
            return Response({"detail": "Duplicate Requests Stripe event ignored.", "duplicate": True})

        if existing is None:
            try:
                event = PaymentWebhookEvent.objects.create(
                    booking=None,
                    stripe_event_id=stripe_event_id,
                    external_reference=external_reference,
                    event_type=mapped_event_type,
                    payload=stripe_event,
                    processed=False,
                )
            except IntegrityError:
                return Response({"detail": "Duplicate Requests Stripe event ignored.", "duplicate": True})
        else:
            event = existing

        if mapped_event_type == PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED:
            order_id = int(metadata.get("requests_order_id") or 0)
            order = RequestOrder.objects.select_for_update().filter(pk=order_id).first()
            if not order:
                return Response({"detail": "Requests order not found."}, status=status.HTTP_404_NOT_FOUND)
            amount_total = stripe_object.get("amount_total")
            if amount_total is not None and int(amount_total) != amount_to_minor_units(order.gross_amount_usd):
                return Response({"detail": "Order payment amount mismatch."}, status=status.HTTP_400_BAD_REQUEST)
            _confirm_order_payment_locked(order=order)

        event.processed = True
        event.processed_at = dj_timezone.now()
        event.save(update_fields=["processed", "processed_at"])

    return Response({"detail": "Requests Stripe webhook processed.", "division": "REQUESTS"})


def submit_order_deliverable(
    *,
    order: RequestOrder,
    provider_user,
    summary: str,
    attachment: PrivateDocument | None = None,
    now: datetime | None = None,
) -> OrderDeliverable:
    now = now or dj_timezone.now()
    if order.provider.user_id != provider_user.id:
        raise RequestsPermissionError("Only the assigned provider can submit deliverables.")

    with transaction.atomic():
        locked = RequestOrder.objects.select_for_update().get(pk=order.pk)
        if locked.order_status not in (
            RequestOrder.OrderStatus.IN_PROGRESS,
            RequestOrder.OrderStatus.REVISION_REQUESTED,
        ):
            raise RequestsConflictError(f"Deliverables cannot be submitted in status {locked.order_status}.")
        if locked.payment_status not in (
            RequestOrder.PaymentStatus.PAID,
            RequestOrder.PaymentStatus.DIRECT_PAYMENT,
        ):
            raise RequestsConflictError("Work and deliverables cannot start before confirmed payment or direct arrangement.")

        next_ver = (locked.deliverables.first().version + 1) if locked.deliverables.exists() else 1
        deliv = OrderDeliverable.objects.create(
            order=locked,
            submitted_by=provider_user,
            version=next_ver,
            summary=summary,
            attachment=attachment,
        )
        locked.order_status = RequestOrder.OrderStatus.DELIVERED
        locked.delivered_at = now
        locked.intervention_eligible_at = now + timedelta(days=INTERVENTION_DAYS)
        locked.save(update_fields=["order_status", "delivered_at", "intervention_eligible_at", "updated_at"])

    notify_division_event(
        user=locked.customer,
        division="REQUESTS",
        event_category="ORDER_DELIVERED",
        title="Deliverable submitted for review",
        body=f"Deliverable v{next_ver} submitted for {locked.title_snapshot}.",
        actor=provider_user,
        extra_metadata={"order_id": locked.id},
    )
    return deliv


def request_order_revision(*, order: RequestOrder, customer, reason: str) -> OrderRevision:
    if order.customer_id != customer.id:
        raise RequestsPermissionError("Only the order customer can request revisions.")

    with transaction.atomic():
        locked = RequestOrder.objects.select_for_update().get(pk=order.pk)
        if locked.order_status != RequestOrder.OrderStatus.DELIVERED:
            raise RequestsConflictError("Revisions can only be requested on delivered orders.")
        if locked.revisions_used >= locked.included_revisions:
            raise RequestsValidationError("Included revision allowance has been reached.")

        rev = OrderRevision.objects.create(order=locked, requested_by=customer, reason=reason)
        locked.revisions_used += 1
        locked.order_status = RequestOrder.OrderStatus.REVISION_REQUESTED
        locked.intervention_eligible_at = None
        locked.save(update_fields=["revisions_used", "order_status", "intervention_eligible_at", "updated_at"])
    return rev


def approve_order_completion(*, order: RequestOrder, customer, now: datetime | None = None) -> RequestOrder:
    now = now or dj_timezone.now()
    if order.customer_id != customer.id:
        raise RequestsPermissionError("Only the order customer can explicitly approve completion.")

    with transaction.atomic():
        locked = RequestOrder.objects.select_for_update().get(pk=order.pk)
        if locked.order_status != RequestOrder.OrderStatus.DELIVERED:
            raise RequestsConflictError("Order must be in DELIVERED status for completion approval.")

        locked.order_status = RequestOrder.OrderStatus.COMPLETED
        locked.approved_at = now
        if locked.pricing_policy_version != "v3_free_direct":
            locked.settlement_status = RequestOrder.SettlementStatus.HELD
            locked.settlement_eligible_at = now + timedelta(days=SETTLEMENT_DAYS)
        locked.save(
            update_fields=[
                "order_status",
                "approved_at",
                "settlement_status",
                "settlement_eligible_at",
                "updated_at",
            ]
        )

    notify_division_event(
        user=locked.provider.user,
        division="REQUESTS",
        event_category="ORDER_COMPLETED",
        title="Order approved and completed",
        body=(
            f"Customer approved {locked.title_snapshot}."
            if locked.pricing_policy_version == "v3_free_direct"
            else f"Customer approved {locked.title_snapshot}. 3-day settlement hold started."
        ),
        actor=customer,
        extra_metadata={"order_id": locked.id},
    )
    return locked


def request_stalled_intervention(
    *,
    order: RequestOrder,
    provider_user,
    reason: str,
    now: datetime | None = None,
) -> OrderInterventionRequest:
    now = now or dj_timezone.now()
    if order.provider.user_id != provider_user.id:
        raise RequestsPermissionError("Only the assigned provider can request stalled-approval intervention.")

    with transaction.atomic():
        locked = RequestOrder.objects.select_for_update().get(pk=order.pk)
        if locked.order_status != RequestOrder.OrderStatus.DELIVERED:
            raise RequestsConflictError("Intervention can only be requested while awaiting customer approval.")
        if not locked.intervention_eligible_at or now < locked.intervention_eligible_at:
            raise RequestsValidationError(
                "Intervention is only eligible after 7 days without customer approval or revision request."
            )
        if hasattr(locked, "intervention_request"):
            raise RequestsConflictError("An intervention request already exists for this order.")

        # Never auto-complete or auto-release funds; escalate for staff review and freeze settlement
        req = OrderInterventionRequest.objects.create(
            order=locked,
            requested_by=provider_user,
            reason=reason,
            status=OrderInterventionRequest.Status.OPEN,
        )
        locked.order_status = RequestOrder.OrderStatus.DISPUTED
        locked.settlement_status = RequestOrder.SettlementStatus.FROZEN
        locked.save(update_fields=["order_status", "settlement_status", "updated_at"])
    return req


def process_requests_settlements(*, now: datetime | None = None) -> int:
    now = now or dj_timezone.now()
    released = 0
    eligible = RequestOrder.objects.filter(
        order_status=RequestOrder.OrderStatus.COMPLETED,
        settlement_status=RequestOrder.SettlementStatus.HELD,
        settlement_eligible_at__lte=now,
    ).select_related("provider", "provider__membership__user")

    for ord_obj in eligible:
        with transaction.atomic():
            locked = RequestOrder.objects.select_for_update().get(pk=ord_obj.pk)
            if locked.settlement_status != RequestOrder.SettlementStatus.HELD:
                continue
            release_pending_to_available(
                provider=locked.provider.user,
                division=Division.REQUESTS,
                order_reference=f"LRQ-ORD-{locked.id}",
                amount=locked.provider_share_usd,
                currency=locked.currency,
                idempotency_prefix=f"requests-settle-{locked.id}",
            )
            locked.settlement_status = RequestOrder.SettlementStatus.RELEASED
            locked.save(update_fields=["settlement_status", "updated_at"])
            released += 1
    return released
