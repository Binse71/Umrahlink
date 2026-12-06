from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone as dj_timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from core.finance import approve_withdrawal, reject_withdrawal, release_pending_to_available
from core.models import (
    Division,
    LedgerEntry,
    ProviderMembership,
    SecurityAuditEvent,
    WithdrawalRequest,
)
from core.permissions import IsStaffWithVerified2FA
from learn.booking_models import LessonBooking
from learn.payment_models import LearnDispute
from requests_div.models import (
    OrderInterventionRequest,
    ProfessionalProfile,
    RequestOrder,
)


def _audit(actor, action_name: str, metadata: dict):
    SecurityAuditEvent.objects.create(
        actor=actor,
        action=action_name,
        metadata=metadata,
    )


class StaffOverviewView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        return Response(
            {
                "memberships_pending": ProviderMembership.objects.filter(
                    status=ProviderMembership.Status.PENDING
                ).count(),
                "withdrawals_pending": WithdrawalRequest.objects.filter(
                    status=WithdrawalRequest.Status.PENDING
                ).count(),
                "learn_disputes_open": LearnDispute.objects.filter(resolved_at__isnull=True).count(),
                "requests_interventions_open": OrderInterventionRequest.objects.filter(
                    status=OrderInterventionRequest.Status.OPEN
                ).count(),
                "learn_bookings_total": LessonBooking.objects.count(),
                "requests_orders_total": RequestOrder.objects.count(),
            }
        )


class StaffMembershipQueueView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        qs = ProviderMembership.objects.select_related("user").order_by("-created_at")[:100]
        return Response(
            [
                {
                    "id": m.id,
                    "user_email": m.user.email,
                    "division": m.division,
                    "status": m.status,
                    "created_at": m.created_at,
                }
                for m in qs
            ]
        )


class StaffMembershipDecideView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def post(self, request, pk: int):
        membership = get_object_or_404(ProviderMembership, pk=pk)
        decision = str(request.data.get("status") or "").upper()
        if decision not in (
            ProviderMembership.Status.APPROVED,
            ProviderMembership.Status.REJECTED,
            ProviderMembership.Status.SUSPENDED,
        ):
            return Response({"detail": "Invalid membership status."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            membership.status = decision
            membership.save(update_fields=["status", "updated_at"])

            if membership.division == Division.UMRAH and hasattr(membership.user, "provider_profile"):
                u_prof = membership.user.provider_profile
                if decision == ProviderMembership.Status.APPROVED:
                    requested_svcs = request.data.get("approved_services")
                    if isinstance(requested_svcs, list) and requested_svcs:
                        u_prof.approved_services = list(dict.fromkeys([str(s).upper() for s in requested_svcs]))
                    elif u_prof.applied_services:
                        u_prof.approved_services = list(u_prof.applied_services)
                    u_prof.verification_status = "APPROVED"
                elif decision == ProviderMembership.Status.REJECTED:
                    u_prof.verification_status = "REJECTED"
                elif decision == ProviderMembership.Status.SUSPENDED:
                    u_prof.verification_status = "SUSPENDED"
                u_prof.save()

            if membership.division == Division.REQUESTS and hasattr(membership, "professional_profile"):
                prof = membership.professional_profile
                prof.application_status = (
                    ProfessionalProfile.ApplicationStatus.APPROVED
                    if decision == ProviderMembership.Status.APPROVED
                    else ProfessionalProfile.ApplicationStatus.REJECTED
                )
                prof.is_discoverable = decision == ProviderMembership.Status.APPROVED
                prof.save(update_fields=["application_status", "is_discoverable", "updated_at"])

            _audit(
                request.user,
                "STAFF_MEMBERSHIP_DECISION",
                {"membership_id": membership.id, "division": membership.division, "decision": decision},
            )
        return Response({"id": membership.id, "status": membership.status})


class StaffWithdrawalQueueView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        qs = WithdrawalRequest.objects.select_related("provider").order_by("-created_at")
        division = (request.query_params.get("division") or "").strip().upper()
        country = (request.query_params.get("country") or "").strip().upper()
        method = (request.query_params.get("method") or "").strip().upper()
        wd_status = (request.query_params.get("status") or "").strip().upper()
        provider_q = (request.query_params.get("provider") or "").strip()
        if division:
            qs = qs.filter(division=division)
        if country:
            qs = qs.filter(payout_country__iexact=country)
        if method:
            qs = qs.filter(payout_method__iexact=method)
        if wd_status:
            qs = qs.filter(status=wd_status)
        if provider_q:
            qs = qs.filter(provider__email__icontains=provider_q)
        return Response(
            [
                {
                    "id": w.id,
                    "provider_email": w.provider.email,
                    "division": w.division,
                    "amount": str(w.amount),
                    "currency": w.currency,
                    "status": w.status,
                    "payout_method": w.payout_method,
                    "payout_country": w.payout_country,
                    "payout_destination_snapshot": w.payout_destination_snapshot,
                    "payout_reference": w.payout_reference,
                    "payment_evidence_note": w.payment_evidence_note,
                    "admin_note": w.admin_note,
                    "created_at": w.created_at,
                }
                for w in qs[:100]
            ]
        )


class StaffWithdrawalDecideView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def post(self, request, pk):
        from core.finance import mark_withdrawal_failed, mark_withdrawal_paid

        wr = get_object_or_404(WithdrawalRequest, pk=pk)
        action = str(request.data.get("action") or "").upper()
        note = str(request.data.get("note") or "")
        tx_ref = str(request.data.get("transaction_reference") or "")
        evidence_note = str(request.data.get("payment_evidence_note") or "")

        if action == "APPROVE":
            updated = approve_withdrawal(withdrawal=wr, staff_user=request.user, note=note)
        elif action == "REJECT":
            updated = reject_withdrawal(withdrawal=wr, staff_user=request.user, note=note)
        elif action == "MARK_PAID":
            from decimal import Decimal, InvalidOperation

            def _opt_dec(key: str):
                raw = request.data.get(key)
                if raw in (None, ""):
                    return None
                try:
                    return Decimal(str(raw))
                except (InvalidOperation, ValueError):
                    return None

            updated = mark_withdrawal_paid(
                withdrawal=wr,
                staff_user=request.user,
                transaction_reference=tx_ref,
                evidence_note=evidence_note,
                external_provider=str(request.data.get("external_provider") or ""),
                transferred_amount=_opt_dec("transferred_amount"),
                destination_currency=str(request.data.get("destination_currency") or ""),
                exchange_rate=_opt_dec("exchange_rate"),
                transfer_fee=_opt_dec("transfer_fee"),
            )
        elif action == "INITIATE_STRIPE_TRANSFER":
            from core.finance import initiate_stripe_connect_transfer

            updated = initiate_stripe_connect_transfer(withdrawal=wr, staff_user=request.user)
        elif action == "MARK_FAILED":
            updated = mark_withdrawal_failed(withdrawal=wr, staff_user=request.user, note=note)
        else:
            return Response(
                {"detail": "Action must be APPROVE, REJECT, MARK_PAID, INITIATE_STRIPE_TRANSFER, or MARK_FAILED."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        _audit(
            request.user,
            "STAFF_WITHDRAWAL_DECISION",
            {"withdrawal_id": str(updated.id), "action": action, "note": note, "tx_ref": tx_ref},
        )
        return Response({"id": updated.id, "status": updated.status, "payout_reference": updated.payout_reference})


class StaffPayoutAvailabilityView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        from payouts.eligibility import get_country_payout_options
        from payouts.models import PayoutCountryConfig

        country = str(request.query_params.get("country") or "").strip().upper()
        if country:
            cfg = PayoutCountryConfig.objects.filter(country_code=country).select_related("updated_by").first()
            return Response(
                {
                    "country_code": country,
                    "config": {
                        "bank_transfer_status": cfg.bank_transfer_status if cfg else None,
                        "bank_required_fields": cfg.bank_required_fields if cfg else [],
                        "mpesa_status": cfg.mpesa_status if cfg else None,
                        "mpesa_operator": cfg.mpesa_operator if cfg else "",
                        "mpesa_calling_code": cfg.mpesa_calling_code if cfg else "",
                        "usdt_status": cfg.usdt_status if cfg else None,
                        "operational_notes": cfg.operational_notes if cfg else "",
                        "updated_by": cfg.updated_by.email if cfg and cfg.updated_by else None,
                        "updated_at": cfg.updated_at if cfg else None,
                    },
                    "effective": get_country_payout_options(country),
                }
            )
        rows = PayoutCountryConfig.objects.select_related("updated_by").order_by("country_code")
        return Response(
            [
                {
                    "country_code": r.country_code,
                    "bank_transfer_status": r.bank_transfer_status,
                    "mpesa_status": r.mpesa_status,
                    "mpesa_operator": r.mpesa_operator,
                    "mpesa_calling_code": r.mpesa_calling_code,
                    "usdt_status": r.usdt_status,
                    "operational_notes": r.operational_notes,
                    "updated_by": r.updated_by.email if r.updated_by else None,
                    "updated_at": r.updated_at,
                }
                for r in rows
            ]
        )

    def post(self, request):
        from core.intl_data import normalize_country_code
        from payouts.eligibility import get_country_payout_options
        from payouts.models import PayoutCountryConfig

        code = normalize_country_code(str(request.data.get("country_code") or ""))
        if not code:
            return Response({"detail": "Valid ISO country_code is required."}, status=status.HTTP_400_BAD_REQUEST)

        valid_statuses = {c for c, _ in PayoutCountryConfig.Availability.choices}
        defaults = {"updated_by": request.user}
        for field in ("bank_transfer_status", "mpesa_status", "usdt_status"):
            if field in request.data and str(request.data[field]).upper() in valid_statuses:
                defaults[field] = str(request.data[field]).upper()
        if "mpesa_operator" in request.data:
            defaults["mpesa_operator"] = str(request.data.get("mpesa_operator") or "").strip()
        if "mpesa_calling_code" in request.data:
            defaults["mpesa_calling_code"] = str(request.data.get("mpesa_calling_code") or "").strip()
        if "operational_notes" in request.data:
            defaults["operational_notes"] = str(request.data.get("operational_notes") or "").strip()
        if "bank_required_fields" in request.data and isinstance(request.data["bank_required_fields"], list):
            defaults["bank_required_fields"] = [str(x).strip() for x in request.data["bank_required_fields"] if str(x).strip()]

        cfg, _ = PayoutCountryConfig.objects.update_or_create(country_code=code, defaults=defaults)
        _audit(
            request.user,
            "STAFF_PAYOUT_AVAILABILITY_UPDATED",
            {"country_code": code, "bank": cfg.bank_transfer_status, "mpesa": cfg.mpesa_status, "usdt": cfg.usdt_status},
        )
        return Response({"country_code": cfg.country_code, "effective": get_country_payout_options(code)})


class StaffInterventionQueueView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        qs = OrderInterventionRequest.objects.select_related("order", "order__provider").order_by("-created_at")[:100]
        return Response(
            [
                {
                    "id": i.id,
                    "order_id": i.order_id,
                    "order_title": i.order.title_snapshot,
                    "provider_name": i.order.provider.display_name,
                    "amount_usd": str(i.order.gross_amount_usd),
                    "status": i.status,
                    "reason": i.reason,
                    "created_at": i.created_at,
                }
                for i in qs
            ]
        )


class StaffInterventionResolveView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def post(self, request, pk: int):
        intervention = get_object_or_404(
            OrderInterventionRequest.objects.select_related("order", "order__provider", "order__provider__membership__user"),
            pk=pk,
        )
        if intervention.status != OrderInterventionRequest.Status.OPEN:
            return Response({"detail": "Intervention already resolved."}, status=status.HTTP_409_CONFLICT)

        decision = str(request.data.get("decision") or "").upper()
        note = str(request.data.get("note") or "")
        if decision not in (
            OrderInterventionRequest.Status.RESOLVED_RELEASE,
            OrderInterventionRequest.Status.RESOLVED_REFUND,
        ):
            return Response({"detail": "Invalid resolution decision."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            order = RequestOrder.objects.select_for_update().get(pk=intervention.order_id)
            intervention.status = decision
            intervention.staff_note = note
            intervention.resolved_by = request.user
            intervention.resolved_at = dj_timezone.now()
            intervention.save()

            if decision == OrderInterventionRequest.Status.RESOLVED_RELEASE:
                release_pending_to_available(
                    provider=order.provider.user,
                    division=Division.REQUESTS,
                    order_reference=f"LRQ-ORD-{order.id}",
                    amount=order.provider_share_usd,
                    currency=order.currency,
                    idempotency_prefix=f"requests-intervention-release-{order.id}",
                )
                order.order_status = RequestOrder.OrderStatus.COMPLETED
                order.settlement_status = RequestOrder.SettlementStatus.RELEASED
            else:
                order.order_status = RequestOrder.OrderStatus.CANCELLED
                order.settlement_status = RequestOrder.SettlementStatus.REVERSED
            order.save(update_fields=["order_status", "settlement_status", "updated_at"])

            _audit(
                request.user,
                "STAFF_INTERVENTION_RESOLVED",
                {"intervention_id": intervention.id, "order_id": order.id, "decision": decision},
            )
        return Response({"id": intervention.id, "status": intervention.status})


class StaffAuditLogView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        rows = SecurityAuditEvent.objects.select_related("actor").order_by("-created_at")[:100]
        return Response(
            [
                {
                    "id": r.id,
                    "actor_email": r.actor.email if r.actor else "SYSTEM",
                    "event_type": r.action,
                    "metadata": r.metadata,
                    "created_at": r.created_at,
                }
                for r in rows
            ]
        )


class StaffDisputeQueueView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        rows = LearnDispute.objects.select_related("booking", "opened_by").order_by("-opened_at")[:100]
        return Response(
            [
                {
                    "id": d.id,
                    "booking_id": d.booking_id,
                    "offer_title": d.booking.offer_title_snapshot,
                    "opened_by_email": d.opened_by.email,
                    "reason": d.reason,
                    "dispute_status": d.booking.dispute_status,
                    "settlement_status": d.booking.settlement_status,
                    "resolved_at": d.resolved_at,
                    "opened_at": d.opened_at,
                }
                for d in rows
            ]
        )


class StaffDisputeResolveView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def post(self, request, pk: int):
        dispute = get_object_or_404(
            LearnDispute.objects.select_related("booking", "booking__teacher", "booking__teacher__membership__user"),
            pk=pk,
        )
        if dispute.resolved_at is not None:
            return Response({"detail": "Dispute already resolved."}, status=status.HTTP_409_CONFLICT)

        decision = str(request.data.get("decision") or "").upper()
        note = str(request.data.get("note") or "")
        if decision not in ("RESOLVED_TEACHER", "RESOLVED_STUDENT"):
            return Response({"detail": "Decision must be RESOLVED_TEACHER or RESOLVED_STUDENT."}, status=400)

        with transaction.atomic():
            bkg = LessonBooking.objects.select_for_update().get(pk=dispute.booking_id)
            dispute.resolution_note = note
            dispute.resolved_by = request.user
            dispute.resolved_at = dj_timezone.now()
            dispute.save(update_fields=["resolution_note", "resolved_by", "resolved_at"])

            bkg.dispute_status = decision
            if decision == "RESOLVED_TEACHER":
                bkg.settlement_status = "HELD"
            else:
                bkg.settlement_status = "REVERSED"
            bkg.save(update_fields=["dispute_status", "settlement_status", "updated_at"])

            _audit(
                request.user,
                "STAFF_LEARN_DISPUTE_RESOLVED",
                {"dispute_id": dispute.id, "booking_id": bkg.id, "decision": decision},
            )
        return Response({"id": dispute.id, "dispute_status": bkg.dispute_status})


class StaffSettingsView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        return Response(
            {
                "enable_link_learn_child_bookings": getattr(settings, "ENABLE_LINK_LEARN_CHILD_BOOKINGS", False),
                "link_learn_enable_model_b": getattr(settings, "LINK_LEARN_ENABLE_MODEL_B", False),
                "link_learn_live_payouts_enabled": getattr(settings, "LINK_LEARN_LIVE_PAYOUTS_ENABLED", False),
                "link_learn_platform_fee_rate": str(getattr(settings, "LINK_LEARN_PLATFORM_FEE_RATE", "0.08")),
                "link_learn_min_withdrawal_usd": str(getattr(settings, "LINK_LEARN_MIN_WITHDRAWAL_USD", "25.00")),
            }
        )
