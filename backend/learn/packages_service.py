from __future__ import annotations

from datetime import datetime, timedelta
from decimal import Decimal, ROUND_DOWN, ROUND_HALF_UP
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone as dj_timezone

from core.notifications import notify_division_event

from .booking_models import (
    BookingStatus,
    DeliveryStatus,
    DisputeStatus,
    LearnPaymentStatus,
    LessonAttendanceEvidence,
    LessonBooking,
    SettlementStatus,
)
from .bookings_service import (
    MAX_ACCEPT_HOURS,
    MIN_LEAD_HOURS,
    PAYMENT_CUTOFF_HOURS,
    BookingConflictError,
    BookingError,
    BookingPermissionError,
    BookingValidationError,
    _get_platform_fee_rate,
    _has_overlapping_booking,
    _log_event,
    _quantize_usd,
    _slot_within_teacher_availability,
    expire_overdue_bookings,
)
from .models import LessonOffer, TeacherProfile
from .package_models import (
    PackageEntitlementLedger,
    PackageLedgerEntryType,
    PackagePaymentStatus,
    PackagePurchase,
    PackageStatus,
)

User = get_user_model()


def get_package_balances(package: PackagePurchase) -> dict:
    agg = package.entitlement_entries.aggregate(
        available=Sum("delta_available"),
        reserved=Sum("delta_reserved"),
        redeemed=Sum("delta_redeemed"),
        refunded=Sum("delta_refunded"),
    )
    available = int(agg["available"] or 0)
    reserved = int(agg["reserved"] or 0)
    redeemed = int(agg["redeemed"] or 0)
    refunded = int(agg["refunded"] or 0)
    purchased = available + reserved + redeemed + refunded
    return {
        "purchased": purchased,
        "available": available,
        "reserved": reserved,
        "redeemed": redeemed,
        "refunded": refunded,
    }


def _compute_per_lesson_split(total_price: Decimal, total_lessons: int) -> tuple[Decimal, Decimal]:
    base = (total_price / Decimal(total_lessons)).quantize(Decimal("0.01"), rounding=ROUND_DOWN)
    remainder = _quantize_usd(total_price - (base * Decimal(total_lessons)))
    return base, remainder


def create_package_purchase(
    *,
    student,
    offer: LessonOffer,
    activate_immediately: bool = False,
    idempotency_key: str | None = None,
    now: datetime | None = None,
) -> PackagePurchase:
    now = now or dj_timezone.now()
    teacher = offer.teacher

    if not getattr(settings, "ENABLE_LINK_LEARN_CHILD_BOOKINGS", False):
        if offer.intended_age_group == "CHILD":
            raise BookingPermissionError(
                "Child packages are currently disabled pending Phase 5.4 family safeguarding."
            )

    if teacher.user_id == student.id:
        raise BookingValidationError("You cannot purchase your own lesson package.")

    if teacher.application_status != "APPROVED" or not teacher.is_discoverable:
        raise BookingValidationError("This teacher is not currently accepting bookings.")

    if not offer.is_active or offer.is_archived or offer.is_trial or (offer.package_lessons_count or 1) < 2:
        raise BookingValidationError("Selected offer is not a valid multi-lesson package.")

    if idempotency_key:
        existing = PackagePurchase.objects.filter(student=student, idempotency_key=idempotency_key).first()
        if existing:
            return existing

    total_lessons = int(offer.package_lessons_count)
    package_price = _quantize_usd(Decimal(offer.price_usd))
    per_lesson, remainder = _compute_per_lesson_split(package_price, total_lessons)
    standard_unit = (
        _quantize_usd(Decimal(offer.regular_unit_price_usd))
        if offer.regular_unit_price_usd
        else _quantize_usd(package_price / Decimal(total_lessons))
    )
    from django.conf import settings as dj_settings

    direct_mode = bool(getattr(dj_settings, "FREE_MARKETPLACE_DIRECT_PAYMENTS", True)) and not activate_immediately
    fee_rate = Decimal("0.0000") if direct_mode else _get_platform_fee_rate()
    initial_payment_status = (
        PackagePaymentStatus.DIRECT_PAYMENT if direct_mode else PackagePaymentStatus.AWAITING_PAYMENT
    )
    policy_version = "v3_free_direct" if direct_mode else "v2_8pct_provider_deducted"

    try:
        with transaction.atomic():
            pkg = PackagePurchase.objects.create(
                student=student,
                teacher=teacher,
                offer=offer,
                status=PackageStatus.PENDING_PAYMENT,
                payment_status=initial_payment_status,
                pricing_policy_version=policy_version,
                total_lessons=total_lessons,
                duration_minutes=offer.duration_minutes,
                currency="USD",
                original_package_price_usd=package_price,
                original_standard_unit_price_usd=standard_unit,
                per_lesson_value_usd=per_lesson,
                final_lesson_adjustment_usd=remainder,
                platform_fee_rate=fee_rate,
                offer_title_snapshot=offer.title[:180],
                idempotency_key=idempotency_key or None,
            )
            if activate_immediately:
                activate_package_purchase(pkg, actor=student, now=now)
                pkg.refresh_from_db()
    except IntegrityError as exc:
        if idempotency_key:
            existing = PackagePurchase.objects.filter(student=student, idempotency_key=idempotency_key).first()
            if existing:
                return existing
        raise BookingConflictError("Duplicate package purchase request.") from exc

    return pkg


def activate_package_purchase(
    package: PackagePurchase,
    *,
    actor=None,
    now: datetime | None = None,
) -> PackagePurchase:
    now = now or dj_timezone.now()
    with transaction.atomic():
        locked = PackagePurchase.objects.select_for_update().get(pk=package.pk)
        if locked.status == PackageStatus.ACTIVE and locked.payment_status == PackagePaymentStatus.PAID:
            return locked
        if locked.entitlement_entries.filter(entry_type=PackageLedgerEntryType.PURCHASED).exists():
            return locked

        locked.status = PackageStatus.ACTIVE
        locked.payment_status = PackagePaymentStatus.PAID
        locked.purchased_at = locked.purchased_at or now
        locked.save(update_fields=["status", "payment_status", "purchased_at", "updated_at"])

        PackageEntitlementLedger.objects.create(
            package=locked,
            entry_type=PackageLedgerEntryType.PURCHASED,
            delta_available=locked.total_lessons,
            note=f"Purchased {locked.total_lessons} lessons (no fixed expiration)",
            created_by=actor,
        )
    return locked


def activate_direct_package_by_teacher(
    package: PackagePurchase,
    *,
    teacher_user,
    note: str = "",
    now: datetime | None = None,
) -> PackagePurchase:
    now = now or dj_timezone.now()
    if package.teacher.user_id != teacher_user.id:
        raise BookingPermissionError("Only the package teacher can activate this direct-payment package.")
    with transaction.atomic():
        locked = PackagePurchase.objects.select_for_update().get(pk=package.pk)
        if locked.status == PackageStatus.ACTIVE:
            return locked
        if locked.status != PackageStatus.PENDING_PAYMENT:
            raise BookingConflictError(f"Package cannot be activated from status {locked.status}.")
        if locked.entitlement_entries.filter(entry_type=PackageLedgerEntryType.PURCHASED).exists():
            return locked

        locked.status = PackageStatus.ACTIVE
        locked.payment_status = PackagePaymentStatus.DIRECT_PAYMENT
        locked.pricing_policy_version = "v3_free_direct"
        locked.purchased_at = locked.purchased_at or now
        locked.save(update_fields=["status", "payment_status", "pricing_policy_version", "purchased_at", "updated_at"])

        PackageEntitlementLedger.objects.create(
            package=locked,
            entry_type=PackageLedgerEntryType.PURCHASED,
            delta_available=locked.total_lessons,
            note=note.strip() or f"Teacher acknowledged direct payment and activated {locked.total_lessons} lessons",
            created_by=teacher_user,
        )
    return locked


def book_lesson_with_package(
    *,
    package: PackagePurchase,
    student,
    start_utc: datetime,
    student_timezone: str = "UTC",
    learning_goal: str = "",
    is_child_learner: bool = False,
    learner_display_name: str = "",
    idempotency_key: str | None = None,
    now: datetime | None = None,
) -> LessonBooking:
    now = now or dj_timezone.now()
    if package.student_id != student.id:
        raise BookingPermissionError("You do not own this package.")

    if not getattr(settings, "ENABLE_LINK_LEARN_CHILD_BOOKINGS", False):
        if is_child_learner or package.offer.intended_age_group == "CHILD":
            raise BookingPermissionError(
                "Child bookings are currently disabled pending Phase 5.4 family safeguarding."
            )

    if idempotency_key:
        existing = LessonBooking.objects.filter(student=student, idempotency_key=idempotency_key).first()
        if existing:
            return existing

    if start_utc < now + timedelta(hours=MIN_LEAD_HOURS):
        raise BookingValidationError(f"Lessons must be booked at least {MIN_LEAD_HOURS} hours in advance.")

    end_utc = start_utc + timedelta(minutes=package.duration_minutes)
    acceptance_deadline = min(
        now + timedelta(hours=MAX_ACCEPT_HOURS),
        start_utc - timedelta(hours=PAYMENT_CUTOFF_HOURS),
    )
    if acceptance_deadline <= now:
        raise BookingValidationError("Selected start time does not allow sufficient time for teacher acceptance.")

    try:
        ZoneInfo(student_timezone or "UTC")
    except ZoneInfoNotFoundError:
        student_timezone = "UTC"

    try:
        with transaction.atomic():
            locked_teacher = TeacherProfile.objects.select_for_update().get(pk=package.teacher_id)
            locked_student = User.objects.select_for_update().get(pk=student.pk)
            locked_pkg = PackagePurchase.objects.select_for_update().get(pk=package.pk)

            expire_overdue_bookings(teacher=locked_teacher, now=now)
            expire_overdue_bookings(student=locked_student, now=now)

            if locked_pkg.status != PackageStatus.ACTIVE or locked_pkg.payment_status not in {
                PackagePaymentStatus.PAID,
                PackagePaymentStatus.DIRECT_PAYMENT,
            }:
                raise BookingConflictError("Package is not active for booking.")

            balances = get_package_balances(locked_pkg)
            if balances["available"] < 1:
                raise BookingConflictError("No available lesson credits remaining in this package.")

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

            lesson_index = balances["redeemed"] + balances["reserved"] + 1
            is_final_lesson = lesson_index == locked_pkg.total_lessons
            lesson_value = _quantize_usd(
                locked_pkg.per_lesson_value_usd
                + (locked_pkg.final_lesson_adjustment_usd if is_final_lesson else Decimal("0.00"))
            )
            fee_rate = Decimal(locked_pkg.platform_fee_rate)
            platform_fee = _quantize_usd(lesson_value * fee_rate)
            teacher_share = _quantize_usd(lesson_value - platform_fee)

            booking = LessonBooking.objects.create(
                student=locked_student,
                teacher=locked_teacher,
                offer=locked_pkg.offer,
                category=locked_pkg.offer.category,
                package_purchase=locked_pkg,
                package_lesson_index=lesson_index,
                booking_status=BookingStatus.REQUESTED,
                delivery_status=DeliveryStatus.NOT_STARTED,
                payment_status=(
                    LearnPaymentStatus.DIRECT_PAYMENT
                    if locked_pkg.pricing_policy_version == "v3_free_direct"
                    else LearnPaymentStatus.PAID
                ),
                pricing_policy_version=locked_pkg.pricing_policy_version,
                settlement_status=SettlementStatus.NONE,
                dispute_status=DisputeStatus.NONE,
                start_utc=start_utc,
                end_utc=end_utc,
                duration_minutes=locked_pkg.duration_minutes,
                student_timezone=student_timezone or "UTC",
                teacher_timezone=locked_teacher.timezone or "UTC",
                acceptance_deadline_at=acceptance_deadline,
                is_trial=False,
                is_child_learner=is_child_learner,
                learner_display_name=learner_display_name[:120],
                learning_goal=learning_goal,
                currency="USD",
                offer_title_snapshot=f"{locked_pkg.offer_title_snapshot} (Lesson {lesson_index}/{locked_pkg.total_lessons})"[:180],
                gross_amount_usd=lesson_value,
                platform_fee_rate=fee_rate,
                platform_fee_usd=platform_fee,
                teacher_share_usd=teacher_share,
                processing_fee_model="MODEL_A",
                idempotency_key=idempotency_key or None,
            )

            LessonAttendanceEvidence.objects.create(booking=booking)

            PackageEntitlementLedger.objects.create(
                package=locked_pkg,
                booking=booking,
                entry_type=PackageLedgerEntryType.RESERVED,
                delta_available=-1,
                delta_reserved=1,
                note=f"Reserved credit for booking #{booking.id}",
                created_by=locked_student,
            )

            _log_event(
                booking,
                actor=locked_student,
                actor_role="STUDENT",
                to_booking_status=BookingStatus.REQUESTED,
                to_delivery_status=DeliveryStatus.NOT_STARTED,
                reason="Package lesson booking requested",
                metadata={"package_id": locked_pkg.id, "lesson_index": lesson_index},
            )
    except IntegrityError as exc:
        if idempotency_key:
            existing = LessonBooking.objects.filter(student=student, idempotency_key=idempotency_key).first()
            if existing:
                return existing
        raise BookingConflictError("This time slot is no longer available.") from exc

    notify_division_event(
        user=package.teacher.user,
        division="LEARN",
        event_category="BOOKING_REQUESTED",
        title="New package lesson request",
        body=f"{student.get_full_name() or student.email} requested a package lesson.",
        actor=student,
        extra_metadata={"booking_id": booking.id, "package_id": package.id},
    )
    return booking


def restore_package_credit_for_booking(booking: LessonBooking, *, actor=None, reason: str = "") -> None:
    if not booking.package_purchase_id:
        return
    with transaction.atomic():
        locked_pkg = PackagePurchase.objects.select_for_update().get(pk=booking.package_purchase_id)
        already_reserved = locked_pkg.entitlement_entries.filter(
            booking=booking, entry_type=PackageLedgerEntryType.RESERVED
        ).exists()
        already_settled = locked_pkg.entitlement_entries.filter(
            booking=booking,
            entry_type__in=[PackageLedgerEntryType.RESTORED, PackageLedgerEntryType.REDEEMED],
        ).exists()
        if not already_reserved or already_settled:
            return
        PackageEntitlementLedger.objects.create(
            package=locked_pkg,
            booking=booking,
            entry_type=PackageLedgerEntryType.RESTORED,
            delta_available=1,
            delta_reserved=-1,
            note=reason or f"Restored credit from booking #{booking.id}",
            created_by=actor,
        )


def redeem_package_credit_for_booking(booking: LessonBooking, *, actor=None) -> None:
    if not booking.package_purchase_id:
        return
    with transaction.atomic():
        locked_pkg = PackagePurchase.objects.select_for_update().get(pk=booking.package_purchase_id)
        already_settled = locked_pkg.entitlement_entries.filter(
            booking=booking,
            entry_type__in=[PackageLedgerEntryType.RESTORED, PackageLedgerEntryType.REDEEMED],
        ).exists()
        if already_settled:
            return
        PackageEntitlementLedger.objects.create(
            package=locked_pkg,
            booking=booking,
            entry_type=PackageLedgerEntryType.REDEEMED,
            delta_reserved=-1,
            delta_redeemed=1,
            note=f"Redeemed credit on completion of booking #{booking.id}",
            created_by=actor,
        )
        balances = get_package_balances(locked_pkg)
        if balances["available"] == 0 and balances["reserved"] == 0 and locked_pkg.status == PackageStatus.ACTIVE:
            locked_pkg.status = PackageStatus.COMPLETED
            locked_pkg.save(update_fields=["status", "updated_at"])


def compute_package_voluntary_cancel_refund(package: PackagePurchase) -> Decimal:
    """
    LL-POL-006 Voluntary Student Package Cancellation:
    max(0, original_package_price - (completed * original_standard_unit_price) - prior_deductions)
    """
    balances = get_package_balances(package)
    completed = Decimal(balances["redeemed"])
    deduction = completed * Decimal(package.original_standard_unit_price_usd)
    raw = Decimal(package.original_package_price_usd) - deduction - Decimal(package.prior_deductions_usd)
    return _quantize_usd(max(Decimal("0.00"), raw))


def compute_package_teacher_termination_refund(package: PackagePurchase) -> Decimal:
    """
    LL-POL-006 Teacher Termination / Account Closure:
    unused_lessons * (original_package_price / total_lessons)
    """
    balances = get_package_balances(package)
    unused = Decimal(balances["available"] + balances["reserved"])
    unit = Decimal(package.original_package_price_usd) / Decimal(package.total_lessons)
    raw = min(Decimal(package.original_package_price_usd), unused * unit)
    return _quantize_usd(max(Decimal("0.00"), raw))


def cancel_package_and_refund(
    *,
    package: PackagePurchase,
    actor,
    termination_type: str = "VOLUNTARY",
) -> tuple[PackagePurchase, Decimal]:
    if actor.id != package.student_id and actor.id != package.teacher.user_id and not getattr(actor, "is_staff", False):
        raise BookingPermissionError("You do not have permission to cancel this package.")

    with transaction.atomic():
        locked_pkg = PackagePurchase.objects.select_for_update().get(pk=package.pk)
        if locked_pkg.status in (PackageStatus.CANCELLED, PackageStatus.REFUNDED, PackageStatus.COMPLETED):
            raise BookingConflictError(f"Package cannot be cancelled in status {locked_pkg.status}.")

        balances = get_package_balances(locked_pkg)
        if balances["reserved"] > 0:
            raise BookingConflictError(
                "Please cancel or complete all reserved lessons in this package before cancelling the package."
            )

        if termination_type == "TEACHER_TERMINATION":
            refund_amount = compute_package_teacher_termination_refund(locked_pkg)
        else:
            refund_amount = compute_package_voluntary_cancel_refund(locked_pkg)

        if balances["available"] > 0:
            PackageEntitlementLedger.objects.create(
                package=locked_pkg,
                entry_type=PackageLedgerEntryType.REFUNDED,
                delta_available=-balances["available"],
                delta_refunded=balances["available"],
                note=f"Package cancelled ({termination_type})",
                created_by=actor,
            )

        locked_pkg.refunded_amount_usd = refund_amount
        locked_pkg.status = PackageStatus.REFUNDED if refund_amount > Decimal("0.00") else PackageStatus.CANCELLED
        if refund_amount >= locked_pkg.original_package_price_usd:
            locked_pkg.payment_status = PackagePaymentStatus.REFUNDED
        elif refund_amount > Decimal("0.00"):
            locked_pkg.payment_status = PackagePaymentStatus.PARTIALLY_REFUNDED
        locked_pkg.save(update_fields=["refunded_amount_usd", "status", "payment_status", "updated_at"])

    return locked_pkg, refund_amount
