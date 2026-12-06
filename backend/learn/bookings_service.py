from __future__ import annotations

from datetime import datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone as dj_timezone

from core.notifications import notify_division_event

from .booking_models import (
    ACTIVE_SLOT_HOLDING_STATUSES,
    BookingStatus,
    BookingStatusEvent,
    DeliveryStatus,
    DisputeStatus,
    FreeTrialEligibility,
    FreeTrialStatus,
    LearnPaymentStatus,
    LessonAttendanceEvidence,
    LessonBooking,
    LessonRescheduleRequest,
    RescheduleStatus,
    SettlementStatus,
)
from .models import LessonOffer, TeacherProfile

User = get_user_model()

MIN_LEAD_HOURS = 4
MAX_ACCEPT_HOURS = 24
MAX_PAY_HOURS = 6
PAYMENT_CUTOFF_HOURS = 1
DISPUTE_WINDOW_HOURS = 48
SETTLEMENT_HOLD_HOURS = 72
NO_SHOW_WAIT_MINUTES = 20
MAX_STUDENT_RESCHEDULES = 2


class BookingError(Exception):
    status_code = 400


class BookingValidationError(BookingError):
    status_code = 400


class BookingPermissionError(BookingError):
    status_code = 403


class BookingConflictError(BookingError):
    status_code = 409


def _quantize_usd(amount: Decimal) -> Decimal:
    return amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _get_platform_fee_rate() -> Decimal:
    raw = getattr(settings, "LINK_LEARN_PLATFORM_FEE_RATE", "0.08")
    return Decimal(str(raw))


def _get_min_checkout_window_minutes() -> int:
    return int(getattr(settings, "LINK_LEARN_MIN_CHECKOUT_WINDOW_MINUTES", 30))


def _log_event(
    booking: LessonBooking,
    *,
    actor=None,
    actor_role: str = "SYSTEM",
    from_booking_status: str = "",
    to_booking_status: str = "",
    from_delivery_status: str = "",
    to_delivery_status: str = "",
    reason: str = "",
    metadata: dict | None = None,
):
    BookingStatusEvent.objects.create(
        booking=booking,
        actor=actor,
        actor_role=actor_role,
        from_booking_status=from_booking_status,
        to_booking_status=to_booking_status,
        from_delivery_status=from_delivery_status,
        to_delivery_status=to_delivery_status,
        reason=reason,
        metadata=metadata or {},
    )


def _restore_trial_if_needed(booking: LessonBooking, now: datetime):
    if not booking.is_trial:
        return
    trial = FreeTrialEligibility.objects.filter(
        student=booking.student,
        teacher=booking.teacher,
        booking=booking,
        status=FreeTrialStatus.RESERVED,
    ).first()
    if trial:
        trial.status = FreeTrialStatus.RESTORED
        trial.restored_at = now
        trial.save(update_fields=["status", "restored_at", "updated_at"])


def _consume_trial_if_needed(booking: LessonBooking, now: datetime):
    if not booking.is_trial:
        return
    trial = FreeTrialEligibility.objects.filter(
        student=booking.student,
        teacher=booking.teacher,
        booking=booking,
    ).first()
    if trial and trial.status != FreeTrialStatus.CONSUMED:
        trial.status = FreeTrialStatus.CONSUMED
        trial.consumed_at = now
        trial.save(update_fields=["status", "consumed_at", "updated_at"])


def _restore_package_if_needed(booking: LessonBooking, *, actor=None, reason: str = ""):
    if not booking.package_purchase_id:
        return
    from .packages_service import restore_package_credit_for_booking

    restore_package_credit_for_booking(booking, actor=actor, reason=reason)


def _redeem_package_if_needed(booking: LessonBooking, *, actor=None):
    if not booking.package_purchase_id:
        return
    from .packages_service import redeem_package_credit_for_booking

    redeem_package_credit_for_booking(booking, actor=actor)


def _slot_within_teacher_availability(
    teacher: TeacherProfile,
    start_utc: datetime,
    end_utc: datetime,
) -> bool:
    try:
        tz = ZoneInfo(teacher.timezone or "UTC")
    except ZoneInfoNotFoundError:
        tz = ZoneInfo("UTC")

    local_start = start_utc.astimezone(tz)
    local_end = end_utc.astimezone(tz)

    # Lesson must fit within a single local calendar day rule window
    if local_start.date() != local_end.date():
        return False

    local_date = local_start.date()
    dow = local_date.weekday()
    start_t = local_start.timetz().replace(tzinfo=None)
    end_t = local_end.timetz().replace(tzinfo=None)

    rules = teacher.availability_rules.filter(is_active=True, day_of_week=dow)
    in_rule = any(r.start_time <= start_t and r.end_time >= end_t for r in rules)
    if not in_rule:
        return False

    blocks = teacher.blocked_dates.filter(date=local_date)
    for b in blocks:
        if b.start_time is None and b.end_time is None:
            return False
        if b.start_time is not None and b.end_time is not None:
            if b.start_time < end_t and b.end_time > start_t:
                return False
    return True


def _has_overlapping_booking(
    *,
    teacher: TeacherProfile,
    student,
    start_utc: datetime,
    end_utc: datetime,
    exclude_booking_id: int | None = None,
) -> tuple[bool, str]:
    qs = LessonBooking.objects.filter(
        booking_status__in=ACTIVE_SLOT_HOLDING_STATUSES,
        start_utc__lt=end_utc,
        end_utc__gt=start_utc,
    )
    if exclude_booking_id:
        qs = qs.exclude(pk=exclude_booking_id)

    if qs.filter(teacher=teacher).exists():
        return True, "Teacher already has an active booking during this time slot."
    if qs.filter(student=student).exists():
        return True, "You already have an active booking during this time slot."
    return False, ""


def expire_overdue_bookings(
    *,
    teacher: TeacherProfile | None = None,
    student=None,
    now: datetime | None = None,
) -> int:
    now = now or dj_timezone.now()
    filters = Q(booking_status=BookingStatus.REQUESTED, acceptance_deadline_at__lte=now) | Q(
        booking_status=BookingStatus.ACCEPTED_AWAITING_PAYMENT,
        payment_deadline_at__lte=now,
    )
    if teacher is not None:
        filters &= Q(teacher=teacher)
    if student is not None:
        filters &= Q(student=student)

    expired_count = 0
    with transaction.atomic():
        overdue = list(LessonBooking.objects.select_for_update().filter(filters).order_by("id"))
        for booking in overdue:
            prev_status = booking.booking_status
            booking.booking_status = BookingStatus.EXPIRED
            if booking.payment_status == LearnPaymentStatus.AWAITING_PAYMENT:
                booking.payment_status = LearnPaymentStatus.FAILED
            booking.save(update_fields=["booking_status", "payment_status", "updated_at"])
            _restore_trial_if_needed(booking, now)
            _restore_package_if_needed(booking, reason="Automatic deadline expiration")
            _log_event(
                booking,
                actor=None,
                actor_role="SYSTEM",
                from_booking_status=prev_status,
                to_booking_status=BookingStatus.EXPIRED,
                reason="Automatic deadline expiration",
            )
            expired_count += 1
    return expired_count


def create_lesson_booking(
    *,
    student,
    offer: LessonOffer,
    start_utc: datetime,
    student_timezone: str = "UTC",
    learning_goal: str = "",
    is_child_learner: bool = False,
    learner_display_name: str = "",
    idempotency_key: str | None = None,
    now: datetime | None = None,
) -> LessonBooking:
    now = now or dj_timezone.now()
    teacher = offer.teacher

    # Child safeguarding gate (disabled throughout Phase 5.3; when enabled in 5.4 requires teacher approval)
    if is_child_learner or offer.intended_age_group == "CHILD":
        if not getattr(settings, "ENABLE_LINK_LEARN_CHILD_BOOKINGS", False):
            raise BookingPermissionError(
                "Child bookings are currently disabled pending Phase 5.4 family safeguarding."
            )
        if not teacher.child_teaching_approved:
            raise BookingPermissionError(
                "This teacher is not safeguarding-approved for child learners."
            )

    if teacher.user_id == student.id:
        raise BookingValidationError("You cannot book your own lesson offer.")

    if teacher.membership.status != "APPROVED":
        raise BookingValidationError("This teacher's Link Learn membership is not active.")

    if teacher.application_status != "APPROVED" or not teacher.is_discoverable:
        raise BookingValidationError("This teacher is not currently accepting bookings.")

    if not offer.is_active or offer.is_archived:
        raise BookingValidationError("This lesson offer is no longer available.")

    if offer.package_lessons_count and offer.package_lessons_count > 1:
        raise BookingValidationError("Package offers must be purchased through the package checkout endpoint.")

    # Idempotency check before acquiring locks
    if idempotency_key:
        existing = LessonBooking.objects.filter(student=student, idempotency_key=idempotency_key).first()
        if existing:
            return existing

    # Lead time validation (4h minimum)
    if start_utc < now + timedelta(hours=MIN_LEAD_HOURS):
        raise BookingValidationError(f"Lessons must be booked at least {MIN_LEAD_HOURS} hours in advance.")

    end_utc = start_utc + timedelta(minutes=offer.duration_minutes)

    # Deadline feasibility check
    min_checkout = timedelta(minutes=_get_min_checkout_window_minutes())
    if offer.is_trial:
        acceptance_deadline = min(
            now + timedelta(hours=MAX_ACCEPT_HOURS),
            start_utc - timedelta(hours=PAYMENT_CUTOFF_HOURS),
        )
    else:
        acceptance_deadline = min(
            now + timedelta(hours=MAX_ACCEPT_HOURS),
            start_utc - timedelta(hours=PAYMENT_CUTOFF_HOURS) - min_checkout,
        )

    if acceptance_deadline <= now:
        raise BookingValidationError(
            "Selected start time does not allow sufficient time for teacher acceptance and checkout."
        )

    try:
        ZoneInfo(student_timezone or "UTC")
    except ZoneInfoNotFoundError:
        student_timezone = "UTC"

    # Deterministic lock ordering: TeacherProfile -> Student User
    try:
        with transaction.atomic():
            locked_teacher = TeacherProfile.objects.select_for_update().get(pk=teacher.pk)
            locked_student = User.objects.select_for_update().get(pk=student.pk)

            expire_overdue_bookings(teacher=locked_teacher, now=now)
            expire_overdue_bookings(student=locked_student, now=now)

            if not _slot_within_teacher_availability(locked_teacher, start_utc, end_utc):
                raise BookingValidationError("Requested slot is outside the teacher's available hours or blocked.")

            has_conflict, conflict_msg = _has_overlapping_booking(
                teacher=locked_teacher,
                student=locked_student,
                start_utc=start_utc,
                end_utc=end_utc,
            )
            if has_conflict:
                raise BookingConflictError(conflict_msg)

            trial_record = None
            if offer.is_trial:
                trial_record = (
                    FreeTrialEligibility.objects.select_for_update()
                    .filter(student=locked_student, teacher=locked_teacher)
                    .first()
                )
                if trial_record and trial_record.status in (FreeTrialStatus.RESERVED, FreeTrialStatus.CONSUMED):
                    raise BookingConflictError(
                        "You have already used or reserved your one-time free trial with this teacher."
                    )

            from django.conf import settings as dj_settings

            direct_mode = bool(getattr(dj_settings, "FREE_MARKETPLACE_DIRECT_PAYMENTS", True))
            fee_rate = Decimal("0.00") if direct_mode else _get_platform_fee_rate()
            gross = Decimal("0.00") if offer.is_trial else _quantize_usd(Decimal(offer.price_usd))
            platform_fee = Decimal("0.00") if direct_mode else (_quantize_usd(gross * fee_rate) if gross > 0 else Decimal("0.00"))
            teacher_share = gross if direct_mode else (_quantize_usd(gross - platform_fee) if gross > 0 else Decimal("0.00"))
            initial_payment_status = (
                LearnPaymentStatus.NOT_REQUIRED
                if offer.is_trial
                else (LearnPaymentStatus.DIRECT_PAYMENT if direct_mode else LearnPaymentStatus.AWAITING_PAYMENT)
            )
            policy_version = "v3_free_direct" if direct_mode else "v2_8pct_provider_deducted"

            booking = LessonBooking.objects.create(
                student=locked_student,
                teacher=locked_teacher,
                offer=offer,
                category=offer.category,
                booking_status=BookingStatus.REQUESTED,
                delivery_status=DeliveryStatus.NOT_STARTED,
                payment_status=initial_payment_status,
                pricing_policy_version=policy_version,
                settlement_status=SettlementStatus.NONE,
                dispute_status=DisputeStatus.NONE,
                start_utc=start_utc,
                end_utc=end_utc,
                duration_minutes=offer.duration_minutes,
                student_timezone=student_timezone or "UTC",
                teacher_timezone=locked_teacher.timezone or "UTC",
                acceptance_deadline_at=acceptance_deadline,
                is_trial=offer.is_trial,
                is_child_learner=is_child_learner,
                learner_display_name=learner_display_name[:120],
                learning_goal=learning_goal,
                currency="USD",
                offer_title_snapshot=offer.title[:180],
                gross_amount_usd=gross,
                platform_fee_rate=fee_rate,
                platform_fee_usd=platform_fee,
                teacher_share_usd=teacher_share,
                processing_fee_model="NONE" if (offer.is_trial or direct_mode) else "MODEL_A",
                idempotency_key=idempotency_key or None,
            )

            LessonAttendanceEvidence.objects.create(booking=booking)

            if offer.is_trial:
                if trial_record:
                    trial_record.status = FreeTrialStatus.RESERVED
                    trial_record.booking = booking
                    trial_record.restored_at = None
                    trial_record.save(update_fields=["status", "booking", "restored_at", "updated_at"])
                else:
                    FreeTrialEligibility.objects.create(
                        student=locked_student,
                        teacher=locked_teacher,
                        status=FreeTrialStatus.RESERVED,
                        booking=booking,
                    )

            _log_event(
                booking,
                actor=locked_student,
                actor_role="STUDENT",
                to_booking_status=BookingStatus.REQUESTED,
                to_delivery_status=DeliveryStatus.NOT_STARTED,
                reason="Lesson booking requested",
            )
    except IntegrityError as exc:
        if idempotency_key:
            existing = LessonBooking.objects.filter(student=student, idempotency_key=idempotency_key).first()
            if existing:
                return existing
        raise BookingConflictError("This time slot or trial eligibility is no longer available.") from exc

    notify_division_event(
        user=teacher.user,
        division="LEARN",
        event_category="BOOKING_REQUESTED",
        title="New lesson booking request",
        body=f"{student.get_full_name() or student.email} requested {offer.title}.",
        actor=student,
        extra_metadata={"booking_id": booking.id, "start_utc": booking.start_utc.isoformat()},
    )
    return booking


def teacher_respond_booking(
    *,
    booking: LessonBooking,
    teacher_user,
    accept: bool,
    reason: str = "",
    now: datetime | None = None,
) -> LessonBooking:
    now = now or dj_timezone.now()
    if booking.teacher.user_id != teacher_user.id:
        raise BookingPermissionError("Only the assigned teacher can respond to this booking.")

    with transaction.atomic():
        locked_teacher = TeacherProfile.objects.select_for_update().get(pk=booking.teacher_id)
        locked = LessonBooking.objects.select_for_update().get(pk=booking.pk)
        expire_overdue_bookings(teacher=locked_teacher, now=now)
        locked.refresh_from_db()

        if locked.booking_status != BookingStatus.REQUESTED:
            raise BookingConflictError(f"Booking cannot be responded to in status {locked.booking_status}.")

        if not accept:
            locked.booking_status = BookingStatus.REJECTED
            locked.cancelled_by_role = "TEACHER"
            locked.cancellation_reason = reason
            if locked.payment_status == LearnPaymentStatus.AWAITING_PAYMENT:
                locked.payment_status = LearnPaymentStatus.NOT_REQUIRED
            locked.save(update_fields=["booking_status", "cancelled_by_role", "cancellation_reason", "payment_status", "updated_at"])
            _restore_trial_if_needed(locked, now)
            _restore_package_if_needed(locked, actor=teacher_user, reason=reason or "Declined by teacher")
            _log_event(
                locked,
                actor=teacher_user,
                actor_role="TEACHER",
                from_booking_status=BookingStatus.REQUESTED,
                to_booking_status=BookingStatus.REJECTED,
                reason=reason or "Declined by teacher",
            )
            notify_division_event(
                user=locked.student,
                division="LEARN",
                event_category="BOOKING_REJECTED",
                title="Lesson request declined",
                body=f"Your request for {locked.offer_title_snapshot} was declined.",
                actor=teacher_user,
                extra_metadata={"booking_id": locked.id},
            )
            return locked

        # Accepting: trials, package lessons, and v3_free_direct lessons confirm immediately
        is_direct = locked.pricing_policy_version == "v3_free_direct"
        if locked.is_trial or locked.package_purchase_id or is_direct:
            if locked.start_utc - timedelta(hours=PAYMENT_CUTOFF_HOURS) <= now:
                raise BookingValidationError("Lesson start time is too close to confirm.")
            locked.booking_status = BookingStatus.CONFIRMED
            if locked.is_trial:
                locked.payment_status = LearnPaymentStatus.NOT_REQUIRED
            elif is_direct:
                locked.payment_status = LearnPaymentStatus.DIRECT_PAYMENT
            locked.confirmed_at = now
            locked.save(update_fields=["booking_status", "payment_status", "confirmed_at", "updated_at"])
            _log_event(
                locked,
                actor=teacher_user,
                actor_role="TEACHER",
                from_booking_status=BookingStatus.REQUESTED,
                to_booking_status=BookingStatus.CONFIRMED,
                reason=(
                    "Package lesson accepted and confirmed"
                    if locked.package_purchase_id
                    else ("Free trial accepted and confirmed" if locked.is_trial else "Lesson accepted and confirmed (direct payment)")
                ),
            )
            notify_division_event(
                user=locked.student,
                division="LEARN",
                event_category="BOOKING_CONFIRMED",
                title="Lesson confirmed",
                body=(
                    f"Your lesson ({locked.offer_title_snapshot}) is confirmed. Arrange payment directly with your teacher."
                    if is_direct and not locked.is_trial and not locked.package_purchase_id
                    else f"Your lesson ({locked.offer_title_snapshot}) is confirmed."
                ),
                actor=teacher_user,
                extra_metadata={"booking_id": locked.id},
            )
            try:
                from .meet_service import provision_google_calendar_meet
                provision_google_calendar_meet(booking=locked, teacher_user=teacher_user)
            except Exception:
                pass
            return locked

        # Paid booking: transition to ACCEPTED_AWAITING_PAYMENT
        payment_deadline = min(
            now + timedelta(hours=MAX_PAY_HOURS),
            locked.start_utc - timedelta(hours=PAYMENT_CUTOFF_HOURS),
        )
        if payment_deadline <= now:
            raise BookingValidationError(
                "Payment cutoff (1 hour before lesson start) has passed; booking cannot be accepted."
            )
        locked.booking_status = BookingStatus.ACCEPTED_AWAITING_PAYMENT
        locked.payment_deadline_at = payment_deadline
        locked.save(update_fields=["booking_status", "payment_deadline_at", "updated_at"])
        _log_event(
            locked,
            actor=teacher_user,
            actor_role="TEACHER",
            from_booking_status=BookingStatus.REQUESTED,
            to_booking_status=BookingStatus.ACCEPTED_AWAITING_PAYMENT,
            reason="Accepted by teacher; awaiting student payment",
            metadata={"payment_deadline_at": payment_deadline.isoformat()},
        )

    notify_division_event(
        user=locked.student,
        division="LEARN",
        event_category="BOOKING_ACCEPTED",
        title="Lesson request accepted — complete payment",
        body=f"Your teacher accepted {locked.offer_title_snapshot}. Complete payment before the deadline.",
        actor=teacher_user,
        extra_metadata={"booking_id": locked.id, "payment_deadline_at": payment_deadline.isoformat()},
    )
    return locked


def compute_cancellation_refund(booking: LessonBooking, *, cancelled_by_role: str, now: datetime | None = None) -> dict:
    now = now or dj_timezone.now()
    if booking.payment_status != LearnPaymentStatus.PAID or booking.gross_amount_usd <= Decimal("0.00"):
        return {
            "refund_ratio": Decimal("0.00"),
            "refund_amount_usd": Decimal("0.00"),
            "retained_amount_usd": Decimal("0.00"),
            "retained_teacher_share_usd": Decimal("0.00"),
            "retained_platform_fee_usd": Decimal("0.00"),
            "tier": "UNPAID_OR_TRIAL",
        }

    if cancelled_by_role in ("TEACHER", "ADMIN", "SYSTEM"):
        refund_ratio = Decimal("1.00")
        tier = "FULL_REFUND_TEACHER_OR_PLATFORM"
    elif booking.late_reschedule_cancellation_lock:
        refund_ratio = Decimal("0.00")
        tier = "LATE_RESCHEDULE_LOCK_NO_REFUND"
    else:
        hours_before = (booking.start_utc - now).total_seconds() / 3600.0
        if hours_before >= 24.0:
            refund_ratio = Decimal("1.00")
            tier = "GE_24H_FULL_REFUND"
        elif hours_before >= 12.0:
            refund_ratio = Decimal("0.50")
            tier = "BETWEEN_12H_24H_HALF_REFUND"
        else:
            refund_ratio = Decimal("0.00")
            tier = "LT_12H_NO_REFUND"

    gross = Decimal(booking.gross_amount_usd)
    refund_amount = _quantize_usd(gross * refund_ratio)
    retained = _quantize_usd(gross - refund_amount)
    retained_fee = _quantize_usd(retained * Decimal(booking.platform_fee_rate))
    retained_teacher = _quantize_usd(retained - retained_fee)
    return {
        "refund_ratio": refund_ratio,
        "refund_amount_usd": refund_amount,
        "retained_amount_usd": retained,
        "retained_teacher_share_usd": retained_teacher,
        "retained_platform_fee_usd": retained_fee,
        "tier": tier,
    }


def cancel_lesson_booking(
    *,
    booking: LessonBooking,
    actor,
    reason: str = "",
    now: datetime | None = None,
) -> tuple[LessonBooking, dict]:
    now = now or dj_timezone.now()
    if actor.id == booking.student_id:
        actor_role = "STUDENT"
    elif actor.id == booking.teacher.user_id:
        actor_role = "TEACHER"
    elif getattr(actor, "is_staff", False):
        actor_role = "ADMIN"
    else:
        raise BookingPermissionError("You do not have permission to cancel this booking.")

    with transaction.atomic():
        locked = LessonBooking.objects.select_for_update().get(pk=booking.pk)
        if locked.booking_status in (
            BookingStatus.CANCELLED,
            BookingStatus.REJECTED,
            BookingStatus.EXPIRED,
            BookingStatus.COMPLETED,
        ):
            raise BookingConflictError(f"Booking cannot be cancelled from status {locked.booking_status}.")

        if locked.start_utc <= now and actor_role == "STUDENT":
            raise BookingValidationError("Cannot cancel a lesson after its scheduled start time.")

        refund_calc = compute_cancellation_refund(locked, cancelled_by_role=actor_role, now=now)
        prev_status = locked.booking_status
        locked.booking_status = BookingStatus.CANCELLED
        locked.cancelled_at = now
        locked.cancelled_by_role = actor_role
        locked.cancellation_reason = reason

        if locked.payment_status == LearnPaymentStatus.AWAITING_PAYMENT:
            locked.payment_status = LearnPaymentStatus.NOT_REQUIRED
        elif locked.payment_status == LearnPaymentStatus.PAID and not locked.package_purchase_id:
            if refund_calc["refund_amount_usd"] >= locked.gross_amount_usd:
                locked.payment_status = LearnPaymentStatus.REFUNDED
                locked.refunded_amount_usd = locked.gross_amount_usd
                locked.settlement_status = SettlementStatus.REVERSED
            elif refund_calc["refund_amount_usd"] > Decimal("0.00"):
                locked.payment_status = LearnPaymentStatus.PARTIALLY_REFUNDED
                locked.refunded_amount_usd = refund_calc["refund_amount_usd"]

        locked.save()
        _restore_trial_if_needed(locked, now)
        if locked.package_purchase_id:
            if refund_calc["refund_ratio"] == Decimal("1.00"):
                _restore_package_if_needed(locked, actor=actor, reason=reason or "Cancelled with credit restoration")
            else:
                _redeem_package_if_needed(locked, actor=actor)
        _log_event(
            locked,
            actor=actor,
            actor_role=actor_role,
            from_booking_status=prev_status,
            to_booking_status=BookingStatus.CANCELLED,
            reason=reason or f"Cancelled by {actor_role.lower()}",
            metadata={
                "tier": refund_calc["tier"],
                "refund_amount_usd": str(refund_calc["refund_amount_usd"]),
            },
        )

    from .meet_service import cancel_google_calendar_event

    cancel_google_calendar_event(booking=locked)

    other_user = locked.teacher.user if actor_role == "STUDENT" else locked.student
    notify_division_event(
        user=other_user,
        division="LEARN",
        event_category="BOOKING_CANCELLED",
        title="Lesson booking cancelled",
        body=f"{locked.offer_title_snapshot} was cancelled ({refund_calc['tier']}).",
        actor=actor,
        extra_metadata={"booking_id": locked.id},
    )
    return locked, refund_calc


def request_lesson_reschedule(
    *,
    booking: LessonBooking,
    actor,
    proposed_start_utc: datetime,
    reason: str = "",
    now: datetime | None = None,
) -> LessonRescheduleRequest:
    now = now or dj_timezone.now()
    if actor.id == booking.student_id:
        actor_role = "STUDENT"
    elif actor.id == booking.teacher.user_id:
        actor_role = "TEACHER"
    else:
        raise BookingPermissionError("Only the student or teacher may request a reschedule.")

    if proposed_start_utc < now + timedelta(hours=MIN_LEAD_HOURS):
        raise BookingValidationError(f"Proposed slot must be at least {MIN_LEAD_HOURS} hours in the future.")

    proposed_end_utc = proposed_start_utc + timedelta(minutes=booking.duration_minutes)

    with transaction.atomic():
        locked_teacher = TeacherProfile.objects.select_for_update().get(pk=booking.teacher_id)
        locked_student = User.objects.select_for_update().get(pk=booking.student_id)
        locked = LessonBooking.objects.select_for_update().get(pk=booking.pk)

        if locked.booking_status != BookingStatus.CONFIRMED:
            raise BookingConflictError("Only confirmed bookings can be rescheduled.")

        if actor_role == "STUDENT" and locked.reschedule_count >= MAX_STUDENT_RESCHEDULES:
            raise BookingValidationError(
                f"Maximum of {MAX_STUDENT_RESCHEDULES} student-initiated reschedules reached for this booking."
            )

        if locked.reschedule_requests.filter(status=RescheduleStatus.PENDING).exists():
            raise BookingConflictError("There is already a pending reschedule request for this booking.")

        if not _slot_within_teacher_availability(locked_teacher, proposed_start_utc, proposed_end_utc):
            raise BookingValidationError("Proposed slot is outside the teacher's available hours or blocked.")

        has_conflict, conflict_msg = _has_overlapping_booking(
            teacher=locked_teacher,
            student=locked_student,
            start_utc=proposed_start_utc,
            end_utc=proposed_end_utc,
            exclude_booking_id=locked.id,
        )
        if has_conflict:
            raise BookingConflictError(conflict_msg)

        is_late = (locked.start_utc - now) < timedelta(hours=24)
        expires_at = min(
            now + timedelta(hours=MAX_ACCEPT_HOURS),
            locked.start_utc,
            proposed_start_utc - timedelta(hours=PAYMENT_CUTOFF_HOURS),
        )
        if expires_at <= now:
            raise BookingValidationError("Insufficient time remaining to propose a reschedule.")

        req = LessonRescheduleRequest.objects.create(
            booking=locked,
            requested_by=actor,
            requested_by_role=actor_role,
            previous_start_utc=locked.start_utc,
            previous_end_utc=locked.end_utc,
            proposed_start_utc=proposed_start_utc,
            proposed_end_utc=proposed_end_utc,
            reason=reason,
            is_late_request=is_late,
            preserves_cancellation_lock=(is_late and actor_role == "STUDENT"),
            status=RescheduleStatus.PENDING,
            expires_at=expires_at,
        )
        _log_event(
            locked,
            actor=actor,
            actor_role=actor_role,
            reason="Reschedule requested",
            metadata={
                "reschedule_id": req.id,
                "proposed_start_utc": proposed_start_utc.isoformat(),
                "is_late_request": is_late,
            },
        )

    other_user = booking.teacher.user if actor_role == "STUDENT" else booking.student
    notify_division_event(
        user=other_user,
        division="LEARN",
        event_category="RESCHEDULE_REQUESTED",
        title="Lesson reschedule requested",
        body=f"A reschedule was requested for {booking.offer_title_snapshot}.",
        actor=actor,
        extra_metadata={"booking_id": booking.id, "reschedule_id": req.id},
    )
    return req


def respond_lesson_reschedule(
    *,
    reschedule_req: LessonRescheduleRequest,
    actor,
    accept: bool,
    now: datetime | None = None,
) -> LessonRescheduleRequest:
    now = now or dj_timezone.now()
    booking = reschedule_req.booking

    if reschedule_req.requested_by_role == "STUDENT":
        if actor.id != booking.teacher.user_id:
            raise BookingPermissionError("Only the teacher can respond to a student reschedule request.")
        responder_role = "TEACHER"
    else:
        if actor.id != booking.student_id:
            raise BookingPermissionError("Only the student can respond to a teacher reschedule request.")
        responder_role = "STUDENT"

    try:
        with transaction.atomic():
            locked_teacher = TeacherProfile.objects.select_for_update().get(pk=booking.teacher_id)
            locked_student = User.objects.select_for_update().get(pk=booking.student_id)
            locked_booking = LessonBooking.objects.select_for_update().get(pk=booking.pk)
            locked_req = LessonRescheduleRequest.objects.select_for_update().get(pk=reschedule_req.pk)

            if locked_req.status != RescheduleStatus.PENDING:
                raise BookingConflictError(f"Reschedule request is already {locked_req.status}.")

            if locked_req.expires_at <= now:
                locked_req.status = RescheduleStatus.EXPIRED
                locked_req.responded_at = now
                locked_req.save(update_fields=["status", "responded_at"])
                raise BookingConflictError("Reschedule request has expired.")

            if not accept:
                locked_req.status = RescheduleStatus.REJECTED
                locked_req.responded_by = actor
                locked_req.responded_at = now
                locked_req.save(update_fields=["status", "responded_by", "responded_at"])
                _log_event(
                    locked_booking,
                    actor=actor,
                    actor_role=responder_role,
                    reason="Reschedule request declined",
                    metadata={"reschedule_id": locked_req.id},
                )
                return locked_req

            if locked_booking.booking_status != BookingStatus.CONFIRMED:
                raise BookingConflictError("Booking is no longer confirmed.")

            if not _slot_within_teacher_availability(
                locked_teacher, locked_req.proposed_start_utc, locked_req.proposed_end_utc
            ):
                raise BookingConflictError("Proposed slot is no longer available in teacher schedule.")

            has_conflict, conflict_msg = _has_overlapping_booking(
                teacher=locked_teacher,
                student=locked_student,
                start_utc=locked_req.proposed_start_utc,
                end_utc=locked_req.proposed_end_utc,
                exclude_booking_id=locked_booking.id,
            )
            if has_conflict:
                raise BookingConflictError(conflict_msg)

            locked_booking.start_utc = locked_req.proposed_start_utc
            locked_booking.end_utc = locked_req.proposed_end_utc
            if locked_req.requested_by_role == "STUDENT":
                locked_booking.reschedule_count += 1
                if locked_req.preserves_cancellation_lock:
                    locked_booking.late_reschedule_cancellation_lock = True
            locked_booking.save(
                update_fields=[
                    "start_utc",
                    "end_utc",
                    "reschedule_count",
                    "late_reschedule_cancellation_lock",
                    "updated_at",
                ]
            )
            from .meet_service import update_google_calendar_event

            update_google_calendar_event(booking=locked_booking)

            locked_req.status = RescheduleStatus.ACCEPTED
            locked_req.responded_by = actor
            locked_req.responded_at = now
            locked_req.save(update_fields=["status", "responded_by", "responded_at"])

            _log_event(
                locked_booking,
                actor=actor,
                actor_role=responder_role,
                reason="Reschedule accepted",
                metadata={
                    "reschedule_id": locked_req.id,
                    "new_start_utc": locked_booking.start_utc.isoformat(),
                },
            )
    except IntegrityError as exc:
        raise BookingConflictError("Proposed time slot conflicts with another active booking.") from exc

    notify_division_event(
        user=locked_req.requested_by,
        division="LEARN",
        event_category="RESCHEDULE_ACCEPTED",
        title="Lesson reschedule accepted",
        body=f"Your reschedule request for {locked_booking.offer_title_snapshot} was accepted.",
        actor=actor,
        extra_metadata={"booking_id": locked_booking.id, "reschedule_id": locked_req.id},
    )
    return locked_req


def record_lesson_checkin(*, booking: LessonBooking, actor, now: datetime | None = None) -> LessonAttendanceEvidence:
    now = now or dj_timezone.now()
    if actor.id == booking.student_id:
        role = "STUDENT"
    elif actor.id == booking.teacher.user_id:
        role = "TEACHER"
    else:
        raise BookingPermissionError("Only lesson participants can check in.")

    if booking.booking_status != BookingStatus.CONFIRMED:
        raise BookingConflictError("Check-in is only available for confirmed lessons.")

    with transaction.atomic():
        locked = LessonBooking.objects.select_for_update().get(pk=booking.pk)
        evidence, _ = LessonAttendanceEvidence.objects.get_or_create(booking=locked)
        if role == "TEACHER":
            evidence.teacher_checked_in_at = evidence.teacher_checked_in_at or now
            evidence.teacher_join_clicked_at = evidence.teacher_join_clicked_at or now
        else:
            evidence.student_checked_in_at = evidence.student_checked_in_at or now
            evidence.student_join_clicked_at = evidence.student_join_clicked_at or now
        evidence.save()

        if locked.delivery_status == DeliveryStatus.NOT_STARTED:
            prev_del = locked.delivery_status
            locked.delivery_status = DeliveryStatus.IN_PROGRESS
            locked.save(update_fields=["delivery_status", "updated_at"])
            _log_event(
                locked,
                actor=actor,
                actor_role=role,
                from_delivery_status=prev_del,
                to_delivery_status=DeliveryStatus.IN_PROGRESS,
                reason=f"{role.title()} checked in",
            )
    return evidence


def confirm_lesson_completion(
    *,
    booking: LessonBooking,
    teacher_user,
    now: datetime | None = None,
) -> LessonBooking:
    now = now or dj_timezone.now()
    if booking.teacher.user_id != teacher_user.id:
        raise BookingPermissionError("Only the assigned teacher can confirm lesson completion.")

    if now < booking.start_utc:
        raise BookingValidationError("Cannot confirm completion before the lesson has started.")

    with transaction.atomic():
        locked = LessonBooking.objects.select_for_update().get(pk=booking.pk)
        if locked.booking_status != BookingStatus.CONFIRMED:
            raise BookingConflictError(f"Cannot confirm completion from status {locked.booking_status}.")

        evidence, _ = LessonAttendanceEvidence.objects.get_or_create(booking=locked)
        evidence.teacher_confirmed_completion_at = now
        evidence.save(update_fields=["teacher_confirmed_completion_at", "updated_at"])

        anchor = max(locked.end_utc, now)
        prev_status = locked.booking_status
        prev_del = locked.delivery_status

        locked.booking_status = BookingStatus.COMPLETED
        locked.delivery_status = DeliveryStatus.COMPLETION_RECORDED
        locked.teacher_confirmed_at = now
        locked.completed_at = now
        locked.dispute_window_ends_at = now + timedelta(hours=DISPUTE_WINDOW_HOURS)
        locked.settlement_eligible_at = anchor + timedelta(hours=SETTLEMENT_HOLD_HOURS)
        if (
            locked.pricing_policy_version != "v3_free_direct"
            and locked.payment_status == LearnPaymentStatus.PAID
            and locked.gross_amount_usd > Decimal("0.00")
        ):
            locked.settlement_status = SettlementStatus.HELD
        locked.save()

        _consume_trial_if_needed(locked, now)
        _redeem_package_if_needed(locked, actor=teacher_user)
        _log_event(
            locked,
            actor=teacher_user,
            actor_role="TEACHER",
            from_booking_status=prev_status,
            to_booking_status=BookingStatus.COMPLETED,
            from_delivery_status=prev_del,
            to_delivery_status=DeliveryStatus.COMPLETION_RECORDED,
            reason="Teacher confirmed lesson completion",
            metadata={"settlement_eligible_at": locked.settlement_eligible_at.isoformat()},
        )

    notify_division_event(
        user=locked.student,
        division="LEARN",
        event_category="LESSON_COMPLETED",
        title="Lesson marked complete",
        body=f"Your teacher confirmed completion of {locked.offer_title_snapshot}.",
        actor=teacher_user,
        extra_metadata={"booking_id": locked.id},
    )
    return locked


def report_lesson_noshow(
    *,
    booking: LessonBooking,
    actor,
    reason: str = "",
    now: datetime | None = None,
) -> LessonBooking:
    now = now or dj_timezone.now()
    if actor.id == booking.student_id:
        role = "STUDENT"
    elif actor.id == booking.teacher.user_id:
        role = "TEACHER"
    else:
        raise BookingPermissionError("Only lesson participants can report a no-show.")

    if now < booking.start_utc + timedelta(minutes=NO_SHOW_WAIT_MINUTES):
        raise BookingValidationError(
            f"No-show can only be reported after waiting {NO_SHOW_WAIT_MINUTES} minutes past the scheduled start time."
        )

    with transaction.atomic():
        locked = LessonBooking.objects.select_for_update().get(pk=booking.pk)
        if locked.booking_status != BookingStatus.CONFIRMED:
            raise BookingConflictError(f"Cannot report no-show for booking in status {locked.booking_status}.")

        evidence, _ = LessonAttendanceEvidence.objects.get_or_create(booking=locked)
        evidence.no_show_reported_by = actor
        evidence.no_show_reported_role = role
        evidence.no_show_reported_at = now
        evidence.no_show_reason = reason
        evidence.save()

        prev_del = locked.delivery_status
        locked.delivery_status = DeliveryStatus.NO_SHOW_REPORTED
        if locked.settlement_status == SettlementStatus.HELD:
            locked.settlement_status = SettlementStatus.FROZEN
        locked.save(update_fields=["delivery_status", "settlement_status", "updated_at"])

        _log_event(
            locked,
            actor=actor,
            actor_role=role,
            from_delivery_status=prev_del,
            to_delivery_status=DeliveryStatus.NO_SHOW_REPORTED,
            reason=reason or f"No-show reported by {role.lower()}",
        )

    other_user = locked.teacher.user if role == "STUDENT" else locked.student
    notify_division_event(
        user=other_user,
        division="LEARN",
        event_category="NOSHOW_REPORTED",
        title="Lesson no-show reported",
        body=f"A no-show was reported for {locked.offer_title_snapshot}.",
        actor=actor,
        extra_metadata={"booking_id": locked.id},
    )
    return locked
