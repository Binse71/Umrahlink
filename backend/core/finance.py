from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone

from accounts.models import User

from .models import Division, LedgerEntry, SecurityAuditEvent, WithdrawalRequest

PLATFORM_COMMISSION_RATE = Decimal("0.08")
MIN_WITHDRAWAL_LEARN_REQUESTS = Decimal("25.00")


def quantize_money(value) -> Decimal:
    return Decimal(str(value or "0.00")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def calculate_commission_split(service_price: Decimal) -> tuple[Decimal, Decimal, Decimal]:
    gross = quantize_money(service_price)
    if gross <= Decimal("0.00"):
        raise ValidationError("Service price must be greater than zero.")
    commission = (gross * PLATFORM_COMMISSION_RATE).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    provider_net = (gross - commission).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return gross, commission, provider_net


def get_provider_balances(provider: User, division: Optional[str] = None) -> dict[str, str]:
    qs = LedgerEntry.objects.filter(provider=provider)
    if division:
        qs = qs.filter(division=division)
    grouped = qs.values("balance_bucket").annotate(total=Sum("amount"))
    totals = {bucket: Decimal("0.00") for bucket in LedgerEntry.BalanceBucket.values}
    for row in grouped:
        bucket = row["balance_bucket"]
        totals[bucket] = quantize_money(row["total"])
    return {
        "pending": f"{totals[LedgerEntry.BalanceBucket.PENDING]:.2f}",
        "available": f"{totals[LedgerEntry.BalanceBucket.AVAILABLE]:.2f}",
        "reserved": f"{totals[LedgerEntry.BalanceBucket.RESERVED]:.2f}",
        "frozen": f"{totals[LedgerEntry.BalanceBucket.FROZEN]:.2f}",
        "refunded": f"{totals[LedgerEntry.BalanceBucket.REFUNDED]:.2f}",
        "paid": f"{totals[LedgerEntry.BalanceBucket.PAID]:.2f}",
        "platform_commission": f"{totals[LedgerEntry.BalanceBucket.PLATFORM]:.2f}",
    }


def _bucket_balance_locked(provider: User, division: str, bucket: str) -> Decimal:
    agg = LedgerEntry.objects.filter(
        provider=provider,
        division=division,
        balance_bucket=bucket,
    ).aggregate(total=Sum("amount"))
    return quantize_money(agg["total"])


def _create_ledger_entry_idempotent(
    *,
    provider: User,
    division: str,
    order_reference: str,
    entry_type: str,
    balance_bucket: str,
    amount: Decimal,
    currency: str,
    idempotency_key: str,
    metadata: Optional[dict] = None,
) -> LedgerEntry:
    existing = LedgerEntry.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        return existing
    try:
        return LedgerEntry.objects.create(
            provider=provider,
            division=division,
            order_reference=order_reference,
            entry_type=entry_type,
            balance_bucket=balance_bucket,
            amount=quantize_money(amount),
            currency=currency,
            idempotency_key=idempotency_key,
            metadata=metadata or {},
        )
    except IntegrityError:
        return LedgerEntry.objects.get(idempotency_key=idempotency_key)


@transaction.atomic
def record_payment_receipt_and_earning(
    *,
    provider: User,
    division: str,
    order_reference: str,
    service_price: Decimal,
    currency: str = "USD",
    idempotency_prefix: str,
) -> tuple[LedgerEntry, LedgerEntry]:
    User.objects.select_for_update().get(id=provider.id)
    gross, commission, provider_net = calculate_commission_split(service_price)

    comm_entry = _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=order_reference,
        entry_type=LedgerEntry.EntryType.PLATFORM_COMMISSION,
        balance_bucket=LedgerEntry.BalanceBucket.PLATFORM,
        amount=commission,
        currency=currency,
        idempotency_key=f"{idempotency_prefix}:commission",
        metadata={"gross": f"{gross:.2f}", "rate": "0.08"},
    )
    earn_entry = _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=order_reference,
        entry_type=LedgerEntry.EntryType.PROVIDER_EARNING,
        balance_bucket=LedgerEntry.BalanceBucket.PENDING,
        amount=provider_net,
        currency=currency,
        idempotency_key=f"{idempotency_prefix}:earning",
        metadata={"gross": f"{gross:.2f}", "commission": f"{commission:.2f}"},
    )
    return comm_entry, earn_entry


@transaction.atomic
def release_pending_to_available(
    *,
    provider: User,
    division: str,
    order_reference: str,
    amount: Decimal,
    currency: str = "USD",
    idempotency_prefix: str,
) -> None:
    User.objects.select_for_update().get(id=provider.id)
    amt = quantize_money(amount)
    if amt <= Decimal("0.00"):
        raise ValidationError("Release amount must be positive.")
    pending_bal = _bucket_balance_locked(provider, division, LedgerEntry.BalanceBucket.PENDING)
    if pending_bal < amt:
        raise ValidationError("Insufficient pending balance to release.")

    _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=order_reference,
        entry_type=LedgerEntry.EntryType.SETTLEMENT_RELEASE,
        balance_bucket=LedgerEntry.BalanceBucket.PENDING,
        amount=-amt,
        currency=currency,
        idempotency_key=f"{idempotency_prefix}:release_debit_pending",
    )
    _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=order_reference,
        entry_type=LedgerEntry.EntryType.SETTLEMENT_RELEASE,
        balance_bucket=LedgerEntry.BalanceBucket.AVAILABLE,
        amount=amt,
        currency=currency,
        idempotency_key=f"{idempotency_prefix}:release_credit_available",
    )


def release_eligible_learn_settlement(
    *,
    provider: User,
    order_reference: str,
    amount: Decimal,
    completed_at,
    now=None,
    currency: str = "USD",
    idempotency_prefix: str,
) -> None:
    from datetime import timedelta

    if completed_at is None:
        raise ValidationError("Lesson completion timestamp is required before settlement.")
    current_time = now or timezone.now()
    if current_time < completed_at + timedelta(days=3):
        raise ValidationError("Link Learn settlement cannot occur earlier than 3 days after lesson completion.")
    release_pending_to_available(
        provider=provider,
        division=Division.LEARN,
        order_reference=order_reference,
        amount=amount,
        currency=currency,
        idempotency_prefix=idempotency_prefix,
    )


@transaction.atomic
def freeze_provider_balance(
    *,
    provider: User,
    division: str,
    order_reference: str,
    amount: Decimal,
    from_bucket: str = LedgerEntry.BalanceBucket.AVAILABLE,
    currency: str = "USD",
    idempotency_prefix: str,
    actor: Optional[User] = None,
) -> None:
    User.objects.select_for_update().get(id=provider.id)
    amt = quantize_money(amount)
    if amt <= Decimal("0.00"):
        raise ValidationError("Freeze amount must be positive.")
    if from_bucket not in {LedgerEntry.BalanceBucket.AVAILABLE, LedgerEntry.BalanceBucket.PENDING}:
        raise ValidationError("Can only freeze PENDING or AVAILABLE balances.")
    current = _bucket_balance_locked(provider, division, from_bucket)
    if current < amt:
        raise ValidationError(f"Insufficient {from_bucket.lower()} balance to freeze.")

    _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=order_reference,
        entry_type=LedgerEntry.EntryType.DISPUTE_FREEZE,
        balance_bucket=from_bucket,
        amount=-amt,
        currency=currency,
        idempotency_key=f"{idempotency_prefix}:freeze_debit",
    )
    _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=order_reference,
        entry_type=LedgerEntry.EntryType.DISPUTE_FREEZE,
        balance_bucket=LedgerEntry.BalanceBucket.FROZEN,
        amount=amt,
        currency=currency,
        idempotency_key=f"{idempotency_prefix}:freeze_credit",
    )
    SecurityAuditEvent.objects.create(
        actor=actor,
        action="BALANCE_FROZEN",
        target_type="provider",
        target_id=str(provider.id),
        metadata={"division": division, "order_reference": order_reference, "amount": f"{amt:.2f}"},
    )


@transaction.atomic
def record_refund_ledger(
    *,
    provider: User,
    division: str,
    order_reference: str,
    provider_amount: Decimal,
    commission_amount: Decimal,
    from_bucket: str = LedgerEntry.BalanceBucket.FROZEN,
    currency: str = "USD",
    idempotency_prefix: str,
) -> None:
    User.objects.select_for_update().get(id=provider.id)
    prov_amt = quantize_money(provider_amount)
    comm_amt = quantize_money(commission_amount)

    # Cap total refunds for an order_reference to the original eligible earnings/commissions
    if prov_amt > Decimal("0.00"):
        original_earning = (
            LedgerEntry.objects.filter(
                provider=provider,
                division=division,
                order_reference=order_reference,
                entry_type=LedgerEntry.EntryType.PROVIDER_EARNING,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        already_refunded = (
            LedgerEntry.objects.filter(
                provider=provider,
                division=division,
                order_reference=order_reference,
                entry_type=LedgerEntry.EntryType.REFUND,
                balance_bucket=LedgerEntry.BalanceBucket.REFUNDED,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        if original_earning > Decimal("0.00") and (already_refunded + prov_amt) > original_earning:
            raise ValidationError("Refund amount exceeds the original eligible provider payment.")
    if prov_amt > Decimal("0.00"):
        current = _bucket_balance_locked(provider, division, from_bucket)
        if current < prov_amt:
            raise ValidationError(f"Insufficient {from_bucket.lower()} balance for refund.")
        _create_ledger_entry_idempotent(
            provider=provider,
            division=division,
            order_reference=order_reference,
            entry_type=LedgerEntry.EntryType.REFUND,
            balance_bucket=from_bucket,
            amount=-prov_amt,
            currency=currency,
            idempotency_key=f"{idempotency_prefix}:refund_debit_provider",
        )
        _create_ledger_entry_idempotent(
            provider=provider,
            division=division,
            order_reference=order_reference,
            entry_type=LedgerEntry.EntryType.REFUND,
            balance_bucket=LedgerEntry.BalanceBucket.REFUNDED,
            amount=prov_amt,
            currency=currency,
            idempotency_key=f"{idempotency_prefix}:refund_credit_refunded",
        )
    if comm_amt > Decimal("0.00"):
        _create_ledger_entry_idempotent(
            provider=provider,
            division=division,
            order_reference=order_reference,
            entry_type=LedgerEntry.EntryType.REFUND,
            balance_bucket=LedgerEntry.BalanceBucket.PLATFORM,
            amount=-comm_amt,
            currency=currency,
            idempotency_key=f"{idempotency_prefix}:refund_debit_platform",
        )


@transaction.atomic
def request_withdrawal(
    *,
    provider: User,
    division: str,
    amount: Decimal,
    idempotency_key: str,
    payout_method: str = "",
    currency: str = "USD",
) -> WithdrawalRequest:
    existing = WithdrawalRequest.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        return existing

    User.objects.select_for_update().get(id=provider.id)
    amt = quantize_money(amount)
    if amt <= Decimal("0.00"):
        raise ValidationError("Withdrawal amount must be positive.")
    if division in {Division.LEARN, Division.REQUESTS} and amt < MIN_WITHDRAWAL_LEARN_REQUESTS:
        raise ValidationError(f"Minimum withdrawal for {division} is ${MIN_WITHDRAWAL_LEARN_REQUESTS}.")

    available = _bucket_balance_locked(provider, division, LedgerEntry.BalanceBucket.AVAILABLE)
    if available < amt:
        raise ValidationError("Insufficient available balance for withdrawal.")

    withdrawal = WithdrawalRequest.objects.create(
        provider=provider,
        division=division,
        amount=amt,
        currency=currency,
        status=WithdrawalRequest.Status.PENDING,
        idempotency_key=idempotency_key,
        payout_method=payout_method,
    )
    _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=f"withdrawal:{withdrawal.id}",
        entry_type=LedgerEntry.EntryType.WITHDRAWAL_RESERVE,
        balance_bucket=LedgerEntry.BalanceBucket.AVAILABLE,
        amount=-amt,
        currency=currency,
        idempotency_key=f"wd:{withdrawal.id}:reserve_debit",
    )
    _create_ledger_entry_idempotent(
        provider=provider,
        division=division,
        order_reference=f"withdrawal:{withdrawal.id}",
        entry_type=LedgerEntry.EntryType.WITHDRAWAL_RESERVE,
        balance_bucket=LedgerEntry.BalanceBucket.RESERVED,
        amount=amt,
        currency=currency,
        idempotency_key=f"wd:{withdrawal.id}:reserve_credit",
    )
    return withdrawal


@transaction.atomic
def approve_withdrawal(*, withdrawal: WithdrawalRequest, staff_user: User, note: str = "") -> WithdrawalRequest:
    wd = WithdrawalRequest.objects.select_for_update().get(id=withdrawal.id)
    if wd.status != WithdrawalRequest.Status.PENDING:
        raise ValidationError("Only pending withdrawals can be approved.")
    wd.status = WithdrawalRequest.Status.APPROVED
    wd.reviewed_by = staff_user
    wd.reviewed_at = timezone.now()
    wd.admin_note = note
    wd.save(update_fields=["status", "reviewed_by", "reviewed_at", "admin_note", "updated_at"])
    SecurityAuditEvent.objects.create(
        actor=staff_user,
        action="WITHDRAWAL_APPROVED",
        target_type="withdrawal",
        target_id=str(wd.id),
        metadata={"amount": f"{wd.amount:.2f}", "division": wd.division},
    )
    return wd


@transaction.atomic
def reject_withdrawal(*, withdrawal: WithdrawalRequest, staff_user: User, note: str = "") -> WithdrawalRequest:
    wd = WithdrawalRequest.objects.select_for_update().get(id=withdrawal.id)
    if wd.status not in {WithdrawalRequest.Status.PENDING, WithdrawalRequest.Status.APPROVED}:
        raise ValidationError("Only pending or approved withdrawals can be rejected.")
    User.objects.select_for_update().get(id=wd.provider_id)

    wd.status = WithdrawalRequest.Status.REJECTED
    wd.reviewed_by = staff_user
    wd.reviewed_at = timezone.now()
    wd.admin_note = note
    wd.save(update_fields=["status", "reviewed_by", "reviewed_at", "admin_note", "updated_at"])

    _create_ledger_entry_idempotent(
        provider=wd.provider,
        division=wd.division,
        order_reference=f"withdrawal:{wd.id}",
        entry_type=LedgerEntry.EntryType.WITHDRAWAL_REVERSAL,
        balance_bucket=LedgerEntry.BalanceBucket.RESERVED,
        amount=-wd.amount,
        currency=wd.currency,
        idempotency_key=f"wd:{wd.id}:reverse_debit",
    )
    _create_ledger_entry_idempotent(
        provider=wd.provider,
        division=wd.division,
        order_reference=f"withdrawal:{wd.id}",
        entry_type=LedgerEntry.EntryType.WITHDRAWAL_REVERSAL,
        balance_bucket=LedgerEntry.BalanceBucket.AVAILABLE,
        amount=wd.amount,
        currency=wd.currency,
        idempotency_key=f"wd:{wd.id}:reverse_credit",
    )
    SecurityAuditEvent.objects.create(
        actor=staff_user,
        action="WITHDRAWAL_REJECTED",
        target_type="withdrawal",
        target_id=str(wd.id),
        metadata={"amount": f"{wd.amount:.2f}", "division": wd.division},
    )
    return wd
