from __future__ import annotations

import uuid
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from bookings import stripe_gateway
from .models import PlatformContribution, SecurityAuditEvent
from .permissions import IsStaffWithVerified2FA

PRESET_AMOUNTS_USD = [5, 10, 20, 50, 100]
MIN_CONTRIBUTION_USD = Decimal("1.00")
MAX_CONTRIBUTION_USD = Decimal("10000.00")


class ContributionConfigView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        live_enabled = bool(getattr(settings, "CONTRIBUTIONS_LIVE_ENABLED", False)) and stripe_gateway.is_configured()
        return Response(
            {
                "live_enabled": live_enabled,
                "recurring_supported": False,  # Requires explicit Stripe Price/Subscription launch confirmation
                "preset_amounts_usd": PRESET_AMOUNTS_USD,
                "min_amount_usd": str(MIN_CONTRIBUTION_USD),
                "max_amount_usd": str(MAX_CONTRIBUTION_USD),
                "currency": "USD",
                "is_charity": False,
                "disclosure": (
                    "Voluntary contributions support the operation and development of Umrah Link. "
                    "Umrah Link is a personally operated initiative, not a registered company or registered charity; contributions are not tax-deductible."
                ),
            }
        )


class ContributionCheckoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_amount = request.data.get("amount_usd")
        try:
            amount = Decimal(str(raw_amount)).quantize(Decimal("0.01"))
        except (InvalidOperation, TypeError, ValueError):
            return Response({"detail": "Enter a valid USD contribution amount."}, status=status.HTTP_400_BAD_REQUEST)

        if amount < MIN_CONTRIBUTION_USD or amount > MAX_CONTRIBUTION_USD:
            return Response(
                {"detail": f"Contribution amount must be between ${MIN_CONTRIBUTION_USD} and ${MAX_CONTRIBUTION_USD} USD."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        currency = str(request.data.get("currency") or "USD").strip().upper()
        if currency != "USD":
            return Response({"detail": "Only USD contributions are currently supported."}, status=status.HTTP_400_BAD_REQUEST)

        ctype = str(request.data.get("contribution_type") or "ONE_TIME").strip().upper()
        if ctype not in {PlatformContribution.ContributionType.ONE_TIME, PlatformContribution.ContributionType.MONTHLY}:
            return Response({"detail": "Invalid contribution_type."}, status=status.HTTP_400_BAD_REQUEST)

        if ctype == PlatformContribution.ContributionType.MONTHLY:
            return Response(
                {
                    "detail": "Recurring monthly contributions require live Stripe subscription activation by the platform owner."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if not bool(getattr(settings, "CONTRIBUTIONS_LIVE_ENABLED", False)) or not stripe_gateway.is_configured():
            return Response(
                {
                    "detail": "Voluntary contribution checkout is currently disabled until launch readiness is confirmed by the owner."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        idem_key = str(request.data.get("idempotency_key") or "").strip() or f"contrib-{uuid.uuid4().hex}"
        existing = PlatformContribution.objects.filter(idempotency_key=idem_key).first()
        if existing and existing.status == PlatformContribution.Status.CONFIRMED:
            return Response({"contribution_id": str(existing.id), "status": existing.status})

        user = request.user if getattr(request.user, "is_authenticated", False) else None
        email = str(request.data.get("email") or (user.email if user else "")).strip()
        public_consent = bool(request.data.get("public_consent", False))

        contrib = existing or PlatformContribution.objects.create(
            user=user,
            contributor_email=email,
            contribution_type=ctype,
            amount_usd=amount,
            currency="USD",
            status=PlatformContribution.Status.PENDING,
            idempotency_key=idem_key,
            public_consent=public_consent,
            note=str(request.data.get("note") or "")[:240],
        )

        frontend_base = getattr(settings, "FRONTEND_BASE_URL", "http://localhost:3000").rstrip("/")
        success_url = f"{frontend_base}/support-us?status=success&contribution_id={contrib.id}&session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = f"{frontend_base}/support-us?status=cancelled&contribution_id={contrib.id}"

        session = stripe_gateway.create_checkout_session(
            booking_id=0,
            booking_reference=f"SUP-{str(contrib.id)[:8].upper()}",
            amount=contrib.amount_usd,
            currency="USD",
            description="Voluntary Support Contribution — Umrah Link",
            success_url=success_url,
            cancel_url=cancel_url,
            customer_email=email,
            payment_method="CARD",
            extra_metadata={
                "purpose": "PLATFORM_CONTRIBUTION",
                "contribution_id": str(contrib.id),
                "contribution_type": contrib.contribution_type,
            },
        )
        contrib.stripe_session_id = str(session.get("id") or "")
        contrib.save(update_fields=["stripe_session_id", "updated_at"])
        return Response(
            {
                "contribution_id": str(contrib.id),
                "checkout_url": session.get("url"),
                "session_id": contrib.stripe_session_id,
                "status": contrib.status,
            },
            status=status.HTTP_201_CREATED,
        )


class ContributionWebhookView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        sig = request.META.get("HTTP_STRIPE_SIGNATURE", "")
        try:
            event = stripe_gateway.construct_event(payload=request.body, signature_header=sig)
        except stripe_gateway.StripeError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        event_type = str(event.get("type") or "")
        obj = ((event.get("data") or {}).get("object") or {})
        metadata = obj.get("metadata") or {}

        # Strict isolation: only process PLATFORM_CONTRIBUTION events
        if metadata.get("purpose") != "PLATFORM_CONTRIBUTION":
            return Response({"received": True, "ignored": True, "reason": "Not a contribution event."})

        contrib_id = str(metadata.get("contribution_id") or "")
        contrib = PlatformContribution.objects.filter(id=contrib_id).first() if contrib_id else None
        if not contrib:
            return Response({"received": True, "ignored": True, "reason": "Contribution record not found."})

        if event_type == "checkout.session.completed" and str(obj.get("payment_status") or "").lower() == "paid":
            paid_currency = str(obj.get("currency") or "").lower()
            paid_amount_total = obj.get("amount_total")
            expected_cents = int((contrib.amount_usd * Decimal("100")).quantize(Decimal("1")))
            if paid_currency and paid_currency != "usd":
                return Response({"received": True, "ignored": True, "reason": "Currency mismatch."})
            if paid_amount_total is not None and int(paid_amount_total) != expected_cents:
                return Response({"received": True, "ignored": True, "reason": "Amount mismatch."})

            if contrib.status != PlatformContribution.Status.CONFIRMED:
                contrib.status = PlatformContribution.Status.CONFIRMED
                contrib.stripe_payment_intent_id = str(obj.get("payment_intent") or "")
                contrib.confirmed_at = timezone.now()
                contrib.save(update_fields=["status", "stripe_payment_intent_id", "confirmed_at", "updated_at"])
                SecurityAuditEvent.objects.create(
                    actor=contrib.user,
                    action="CONTRIBUTION_CONFIRMED",
                    target_type="contribution",
                    target_id=str(contrib.id),
                    metadata={"amount_usd": str(contrib.amount_usd), "type": contrib.contribution_type},
                )
                recipient_email = (contrib.user.email if contrib.user else "") or contrib.contributor_email
                if recipient_email:
                    try:
                        send_mail(
                            subject="Thank you for supporting Umrah Link",
                            message=(
                                f"Thank you for your voluntary contribution of ${contrib.amount_usd:.2f} USD "
                                "to Umrah Link.\n\n"
                                "Please note: Umrah Link is a commercial marketplace platform, not a registered "
                                "charity, and this voluntary contribution is not tax-deductible."
                            ),
                            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@linkumrah.com"),
                            recipient_list=[recipient_email],
                            fail_silently=True,
                        )
                    except Exception:
                        pass
        elif event_type in {"checkout.session.expired", "payment_intent.payment_failed"}:
            if contrib.status == PlatformContribution.Status.PENDING:
                contrib.status = PlatformContribution.Status.FAILED
                contrib.save(update_fields=["status", "updated_at"])

        return Response({"received": True, "contribution_id": str(contrib.id), "status": contrib.status})


class StaffContributionListView(APIView):
    permission_classes = [IsStaffWithVerified2FA]

    def get(self, request):
        rows = PlatformContribution.objects.select_related("user").order_by("-created_at")[:100]
        return Response(
            [
                {
                    "id": str(c.id),
                    "user_email": c.user.email if c.user else (c.contributor_email or "Guest"),
                    "contribution_type": c.contribution_type,
                    "amount_usd": f"{c.amount_usd:.2f}",
                    "currency": c.currency,
                    "status": c.status,
                    "public_consent": c.public_consent,
                    "confirmed_at": c.confirmed_at,
                    "created_at": c.created_at,
                }
                for c in rows
            ]
        )
