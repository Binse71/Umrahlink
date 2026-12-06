from __future__ import annotations

from datetime import datetime
from decimal import Decimal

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
    create_refund,
    retrieve_checkout_session,
)
from core.finance import (
    freeze_provider_balance,
    get_provider_balances,
    record_payment_receipt_and_earning,
    release_eligible_learn_settlement,
)
from core.models import Division, LedgerEntry, WithdrawalRequest
from core.notifications import notify_division_event

from .booking_models import (
    BookingStatus,
    DeliveryStatus,
    DisputeStatus,
    LearnPaymentStatus,
    LessonBooking,
    SettlementStatus,
)
from .bookings_service import (
    PAYMENT_CUTOFF_HOURS,
    BookingConflictError,
    BookingError,
    BookingPermissionError,
    BookingValidationError,
    _log_event,
    _quantize_usd,
    expire_overdue_bookings,
)
from .package_models import PackagePaymentStatus, PackagePurchase, PackageStatus
from .packages_service import activate_package_purchase
from .payment_models import LearnDispute, LearnPaymentTransaction


def _resolve_processing_fee_model() -> str:
    return "MODEL_B" if getattr(settings, "LINK_LEARN_ENABLE_MODEL_B", False) else "MODEL_A"


def _compute_teacher_net_for_settlement(booking: LessonBooking) -> Decimal:
    share = Decimal(booking.teacher_share_usd)
    if booking.processing_fee_model == "MODEL_A":
        fee = Decimal(booking.actual_processing_fee_usd or booking.estimated_processing_fee_usd or Decimal("0.00"))
        return _quantize_usd(max(Decimal("0.00"), share - fee))
    return _quantize_usd(share)


def initiate_booking_checkout(
    *,
    booking: LessonBooking,
    student,
    payment_method: str = "CARD",
    now: datetime | None = None,
) -> dict:
    now = now or dj_timezone.now()
    if booking.student_id != student.id:
        raise BookingPermissionError("Only the booking student can initiate payment.")

    expire_overdue_bookings(teacher=booking.teacher, student=student, now=now)
    booking.refresh_from_db()

    if booking.pricing_policy_version == "v3_free_direct" or booking.payment_status == LearnPaymentStatus.DIRECT_PAYMENT:
        raise BookingValidationError(
            "Payments for new Link Learn lessons are arranged directly between student and teacher."
        )

    if booking.is_trial or booking.package_purchase_id:
        raise BookingValidationError("This booking does not require separate checkout payment.")

    if booking.booking_status != BookingStatus.ACCEPTED_AWAITING_PAYMENT:
        raise BookingConflictError(f"Booking cannot be paid in status {booking.booking_status}.")

    if booking.payment_deadline_at and booking.payment_deadline_at <= now:
        raise BookingConflictError("Payment deadline has expired for this booking.")

    from datetime import timedelta

    if booking.start_utc - timedelta(hours=PAYMENT_CUTOFF_HOURS) <= now:
        raise BookingConflictError("Payment cutoff (1 hour before lesson start) has passed.")

    frontend_base = getattr(settings, "FRONTEND_BASE_URL", "http://localhost:3000").rstrip("/")
    success_url = f"{frontend_base}/learn/payments/success?booking_id={booking.id}&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{frontend_base}/learn/payments/cancel?booking_id={booking.id}"
    ref = f"LRN-BKG-{booking.id}"

    try:
        session = create_checkout_session(
            booking_id=booking.id,
            booking_reference=ref,
            amount=booking.gross_amount_usd,
            currency=booking.currency,
            description=f"Link Learn: {booking.offer_title_snapshot}",
            success_url=success_url,
            cancel_url=cancel_url,
            customer_email=student.email or "",
            payment_method=payment_method,
            extra_metadata={
                "division": "LEARN",
                "learn_target_type": "BOOKING",
                "learn_booking_id": str(booking.id),
            },
        )
    except StripeAPIError as exc:
        raise BookingError(f"Unable to start checkout: {exc}") from exc

    session_id = str(session.get("id") or "")
    LearnPaymentTransaction.objects.create(
        target_type=LearnPaymentTransaction.TargetType.BOOKING,
        booking=booking,
        student=student,
        stripe_session_id=session_id,
        stripe_payment_intent_id=str(session.get("payment_intent") or ""),
        amount_usd=booking.gross_amount_usd,
        currency=booking.currency,
        processing_fee_model=_resolve_processing_fee_model(),
        status=LearnPaymentTransaction.Status.INITIATED,
        raw_payload=session,
    )
    return {
        "session_id": session_id,
        "checkout_url": session.get("url", ""),
        "booking_id": booking.id,
        "amount_usd": str(booking.gross_amount_usd),
    }


def initiate_package_checkout(
    *,
    package: PackagePurchase,
    student,
    payment_method: str = "CARD",
) -> dict:
    if package.student_id != student.id:
        raise BookingPermissionError("Only the package owner can initiate payment.")
    if package.pricing_policy_version == "v3_free_direct" or package.payment_status == PackagePaymentStatus.DIRECT_PAYMENT:
        raise BookingValidationError(
            "Payments for new Link Learn packages are arranged directly between student and teacher."
        )
    if package.status != PackageStatus.PENDING_PAYMENT or package.payment_status != PackagePaymentStatus.AWAITING_PAYMENT:
        raise BookingConflictError(f"Package cannot be paid in status {package.status}.")

    frontend_base = getattr(settings, "FRONTEND_BASE_URL", "http://localhost:3000").rstrip("/")
    success_url = f"{frontend_base}/learn/payments/success?package_id={package.id}&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{frontend_base}/learn/payments/cancel?package_id={package.id}"
    ref = f"LRN-PKG-{package.id}"

    try:
        session = create_checkout_session(
            booking_id=package.id,
            booking_reference=ref,
            amount=package.original_package_price_usd,
            currency=package.currency,
            description=f"Link Learn Package: {package.offer_title_snapshot}",
            success_url=success_url,
            cancel_url=cancel_url,
            customer_email=student.email or "",
            payment_method=payment_method,
            extra_metadata={
                "division": "LEARN",
                "learn_target_type": "PACKAGE",
                "learn_package_id": str(package.id),
            },
        )
    except StripeAPIError as exc:
        raise BookingError(f"Unable to start package checkout: {exc}") from exc

    session_id = str(session.get("id") or "")
    LearnPaymentTransaction.objects.create(
        target_type=LearnPaymentTransaction.TargetType.PACKAGE,
        package=package,
        student=student,
        stripe_session_id=session_id,
        stripe_payment_intent_id=str(session.get("payment_intent") or ""),
        amount_usd=package.original_package_price_usd,
        currency=package.currency,
        processing_fee_model=_resolve_processing_fee_model(),
        status=LearnPaymentTransaction.Status.INITIATED,
        raw_payload=session,
    )
    return {
        "session_id": session_id,
        "checkout_url": session.get("url", ""),
        "package_id": package.id,
        "amount_usd": str(package.original_package_price_usd),
    }


def _confirm_booking_payment_locked(
    *,
    booking: LessonBooking,
    stripe_session_id: str,
    payment_intent_id: str = "",
    actual_fee_usd: Decimal | None = None,
    now: datetime | None = None,
) -> LessonBooking:
    now = now or dj_timezone.now()
    if booking.booking_status == BookingStatus.CONFIRMED and booking.payment_status == LearnPaymentStatus.PAID:
        return booking
    if booking.booking_status != BookingStatus.ACCEPTED_AWAITING_PAYMENT:
        raise BookingConflictError(f"Booking is in non-payable status {booking.booking_status}.")

    booking.booking_status = BookingStatus.CONFIRMED
    booking.payment_status = LearnPaymentStatus.PAID
    booking.confirmed_at = now
    if actual_fee_usd is not None:
        booking.actual_processing_fee_usd = _quantize_usd(actual_fee_usd)
    booking.save()

    LearnPaymentTransaction.objects.filter(stripe_session_id=stripe_session_id).update(
        status=LearnPaymentTransaction.Status.SUCCEEDED,
        stripe_payment_intent_id=payment_intent_id or "",
        processing_fee_usd=booking.actual_processing_fee_usd or Decimal("0.00"),
    )

    record_payment_receipt_and_earning(
        provider=booking.teacher.user,
        division=Division.LEARN,
        order_reference=f"LRN-BKG-{booking.id}",
        service_price=booking.gross_amount_usd,
        currency=booking.currency,
        idempotency_prefix=f"learn-booking-{booking.id}",
    )

    _log_event(
        booking,
        actor=booking.student,
        actor_role="STUDENT",
        from_booking_status=BookingStatus.ACCEPTED_AWAITING_PAYMENT,
        to_booking_status=BookingStatus.CONFIRMED,
        reason="Stripe payment confirmed",
        metadata={"stripe_session_id": stripe_session_id},
    )

    notify_division_event(
        user=booking.teacher.user,
        division="LEARN",
        event_category="BOOKING_CONFIRMED",
        title="Lesson payment confirmed",
        body=f"Payment received for {booking.offer_title_snapshot}. Lesson is confirmed.",
        actor=booking.student,
        extra_metadata={"booking_id": booking.id},
    )
    return booking


def verify_learn_checkout_session(*, session_id: str, user) -> dict:
    tx = LearnPaymentTransaction.objects.filter(stripe_session_id=session_id, student=user).first()
    if not tx:
        raise BookingValidationError("Checkout session not found for your account.")
    try:
        session = retrieve_checkout_session(session_id=session_id)
    except StripeAPIError as exc:
        raise BookingError(f"Unable to verify checkout session: {exc}") from exc

    if str(session.get("payment_status") or "").lower() != "paid":
        return {"paid": False, "status": session.get("payment_status", "unpaid")}

    if tx.target_type == LearnPaymentTransaction.TargetType.BOOKING and tx.booking_id:
        with transaction.atomic():
            booking = LessonBooking.objects.select_for_update().get(pk=tx.booking_id)
            _confirm_booking_payment_locked(
                booking=booking,
                stripe_session_id=session_id,
                payment_intent_id=str(session.get("payment_intent") or ""),
            )
        return {"paid": True, "target_type": "BOOKING", "booking_id": tx.booking_id}

    if tx.target_type == LearnPaymentTransaction.TargetType.PACKAGE and tx.package_id:
        with transaction.atomic():
            pkg = PackagePurchase.objects.select_for_update().get(pk=tx.package_id)
            activate_package_purchase(pkg, actor=user)
            tx.status = LearnPaymentTransaction.Status.SUCCEEDED
            tx.save(update_fields=["status", "updated_at"])
        return {"paid": True, "target_type": "PACKAGE", "package_id": tx.package_id}

    return {"paid": False}


def handle_learn_stripe_webhook_event(
    *,
    stripe_event: dict,
    stripe_event_id: str,
    stripe_event_type: str,
    stripe_object: dict,
    mapped_event_type: str,
) -> Response:
    metadata = stripe_object.get("metadata") if isinstance(stripe_object.get("metadata"), dict) else {}
    target_type = str(metadata.get("learn_target_type") or "").upper()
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
            return Response({"detail": "Duplicate Learn Stripe event ignored.", "duplicate": True})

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
                return Response({"detail": "Duplicate Learn Stripe event ignored.", "duplicate": True})
        else:
            event = existing

        if mapped_event_type == PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED:
            amount_total = stripe_object.get("amount_total")
            if target_type == "BOOKING":
                booking_id = int(metadata.get("learn_booking_id") or 0)
                booking = LessonBooking.objects.select_for_update().filter(pk=booking_id).first()
                if not booking:
                    return Response({"detail": "Learn booking not found."}, status=status.HTTP_404_NOT_FOUND)
                if amount_total is not None and int(amount_total) != amount_to_minor_units(booking.gross_amount_usd):
                    return Response({"detail": "Payment amount mismatch."}, status=status.HTTP_400_BAD_REQUEST)
                _confirm_booking_payment_locked(
                    booking=booking,
                    stripe_session_id=str(stripe_object.get("id") or external_reference),
                    payment_intent_id=str(stripe_object.get("payment_intent") or ""),
                )
            elif target_type == "PACKAGE":
                package_id = int(metadata.get("learn_package_id") or 0)
                pkg = PackagePurchase.objects.select_for_update().filter(pk=package_id).first()
                if not pkg:
                    return Response({"detail": "Learn package not found."}, status=status.HTTP_404_NOT_FOUND)
                if amount_total is not None and int(amount_total) != amount_to_minor_units(pkg.original_package_price_usd):
                    return Response({"detail": "Package payment amount mismatch."}, status=status.HTTP_400_BAD_REQUEST)
                activate_package_purchase(pkg, actor=pkg.student)
                LearnPaymentTransaction.objects.filter(
                    stripe_session_id=str(stripe_object.get("id") or external_reference)
                ).update(
                    status=LearnPaymentTransaction.Status.SUCCEEDED,
                    stripe_payment_intent_id=str(stripe_object.get("payment_intent") or ""),
                )

        elif mapped_event_type == PaymentWebhookEvent.EventType.PAYMENT_FAILED:
            LearnPaymentTransaction.objects.filter(stripe_session_id=external_reference).update(
                status=LearnPaymentTransaction.Status.FAILED
            )

        event.processed = True
        event.processed_at = dj_timezone.now()
        event.save(update_fields=["processed", "processed_at"])

    return Response({"detail": "Learn Stripe webhook processed.", "division": "LEARN", "event_type": mapped_event_type})


def open_learn_dispute(*, booking: LessonBooking, student, reason: str, now: datetime | None = None) -> LearnDispute:
    now = now or dj_timezone.now()
    if booking.student_id != student.id:
        raise BookingPermissionError("Only the booking student can open a dispute.")
    if booking.booking_status != BookingStatus.COMPLETED:
        raise BookingConflictError("Disputes can only be opened after lesson completion is recorded.")
    if booking.dispute_window_ends_at and now > booking.dispute_window_ends_at:
        raise BookingValidationError("The 48-hour dispute window for this lesson has closed.")
    if booking.dispute_status != DisputeStatus.NONE:
        raise BookingConflictError("A dispute is already open or resolved for this lesson.")

    with transaction.atomic():
        locked = LessonBooking.objects.select_for_update().get(pk=booking.pk)
        dispute = LearnDispute.objects.create(booking=locked, opened_by=student, reason=reason)

        prev_del = locked.delivery_status
        locked.dispute_status = DisputeStatus.OPEN
        locked.delivery_status = DeliveryStatus.UNDER_REVIEW
        if locked.settlement_status == SettlementStatus.HELD:
            locked.settlement_status = SettlementStatus.FROZEN
        elif locked.settlement_status == SettlementStatus.RELEASED:
            net_amt = _compute_teacher_net_for_settlement(locked)
            if net_amt > Decimal("0.00"):
                freeze_provider_balance(
                    provider=locked.teacher.user,
                    division=Division.LEARN,
                    order_reference=f"LRN-BKG-{locked.id}",
                    amount=net_amt,
                    from_bucket=LedgerEntry.BalanceBucket.AVAILABLE,
                    idempotency_prefix=f"learn-dispute-freeze-{locked.id}",
                    actor=student,
                )
            locked.settlement_status = SettlementStatus.FROZEN

        locked.save(update_fields=["dispute_status", "delivery_status", "settlement_status", "updated_at"])
        _log_event(
            locked,
            actor=student,
            actor_role="STUDENT",
            from_delivery_status=prev_del,
            to_delivery_status=DeliveryStatus.UNDER_REVIEW,
            reason=f"Student opened dispute: {reason}",
        )
    return dispute


def process_learn_settlements(*, now: datetime | None = None) -> int:
    now = now or dj_timezone.now()
    released_count = 0
    eligible = LessonBooking.objects.filter(
        booking_status=BookingStatus.COMPLETED,
        settlement_status=SettlementStatus.HELD,
        dispute_status=DisputeStatus.NONE,
        settlement_eligible_at__lte=now,
    ).select_related("teacher", "teacher__membership__user")

    for bkg in eligible:
        with transaction.atomic():
            locked = LessonBooking.objects.select_for_update().get(pk=bkg.pk)
            if (
                locked.settlement_status != SettlementStatus.HELD
                or locked.dispute_status != DisputeStatus.NONE
                or not locked.teacher_confirmed_at
            ):
                continue
            net_amt = _compute_teacher_net_for_settlement(locked)
            if net_amt > Decimal("0.00"):
                release_eligible_learn_settlement(
                    provider=locked.teacher.user,
                    order_reference=f"LRN-BKG-{locked.id}",
                    amount=net_amt,
                    completed_at=max(locked.end_utc, locked.teacher_confirmed_at),
                    now=now,
                    currency=locked.currency,
                    idempotency_prefix=f"learn-settle-{locked.id}",
                )
            locked.settlement_status = SettlementStatus.RELEASED
            locked.delivery_status = DeliveryStatus.DELIVERED
            locked.save(update_fields=["settlement_status", "delivery_status", "updated_at"])
            _log_event(
                locked,
                actor=None,
                actor_role="SYSTEM",
                from_delivery_status=DeliveryStatus.COMPLETION_RECORDED,
                to_delivery_status=DeliveryStatus.DELIVERED,
                reason="72-hour settlement hold released",
            )
            released_count += 1
    return released_count


def request_teacher_withdrawal(*, teacher_user, amount_usd: Decimal, payout_method: str = "BANK_TRANSFER") -> WithdrawalRequest:
    min_withdrawal = Decimal(str(getattr(settings, "LINK_LEARN_MIN_WITHDRAWAL_USD", "25.00")))
    amt = _quantize_usd(Decimal(amount_usd))
    if amt < min_withdrawal:
        raise BookingValidationError(f"Minimum withdrawal amount is ${min_withdrawal:.2f} USD.")

    balances = get_provider_balances(teacher_user, Division.LEARN)
    available = Decimal(balances["available"])
    if amt > available:
        raise BookingValidationError("Requested withdrawal exceeds available Link Learn balance.")

    return WithdrawalRequest.objects.create(
        provider=teacher_user,
        division=Division.LEARN,
        amount=amt,
        currency="USD",
        status=WithdrawalRequest.Status.PENDING,
        payout_method=payout_method,
    )
