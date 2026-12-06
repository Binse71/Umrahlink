from django.db.models import Q
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import ProviderProfile, User
from bookings.models import Booking

from .eligibility import get_country_payout_options
from .models import PayoutLedger, ProviderPayoutProfile
from .permissions import IsPlatformAdmin
from .serializers import PayoutActionSerializer, PayoutLedgerSerializer, ProviderPayoutProfileSerializer
from .services import sync_payout_ledger_for_booking


def validate_payout_approval_preconditions(*, booking: Booking):
    if booking.status != Booking.Status.COMPLETED:
        raise ValidationError("Payout approval requires a completed booking.")
    if not booking.has_both_completion_confirmations:
        raise ValidationError("Payout approval requires both provider and customer completion confirmations.")
    if booking.escrow_status != Booking.EscrowStatus.RELEASED:
        raise ValidationError("Payout approval requires escrow status RELEASED.")

    try:
        dispute = booking.dispute
    except Exception:
        dispute = None

    if dispute and dispute.status in {"OPEN", "UNDER_REVIEW"}:
        raise ValidationError("Payout approval is blocked while the booking has an open dispute.")


class PayoutEligibilityView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        country = str(request.query_params.get("country") or "").strip()
        return Response(get_country_payout_options(country))


class StripeConnectStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from django.conf import settings
        from bookings import stripe_gateway

        pp = ProviderPayoutProfile.objects.filter(user=request.user).first()
        if pp is None and getattr(request.user, "provider_profile", None) is not None:
            pp = ProviderPayoutProfile.objects.filter(provider=request.user.provider_profile).first()

        connect_enabled = bool(getattr(settings, "STRIPE_CONNECT_ENABLED", False))
        live_transfers_enabled = bool(getattr(settings, "STRIPE_CONNECT_LIVE_TRANSFERS_ENABLED", False))
        current_status = pp.stripe_connect_status if pp else ProviderPayoutProfile.ConnectStatus.NOT_CONNECTED
        account_id = pp.stripe_connect_account_id if pp else ""
        capabilities_info: dict = {}

        if pp and account_id and connect_enabled and stripe_gateway.is_configured():
            try:
                acct = stripe_gateway.retrieve_connect_account(account_id=account_id)
                derived_status, capabilities_info = stripe_gateway.derive_connect_status(acct)
                if derived_status != pp.stripe_connect_status:
                    pp.stripe_connect_status = derived_status
                    pp.save(update_fields=["stripe_connect_status", "updated_at"])
                current_status = derived_status
            except stripe_gateway.StripeError as exc:
                capabilities_info["sync_error"] = str(exc)

        return Response(
            {
                "connect_enabled": connect_enabled,
                "live_transfers_enabled": live_transfers_enabled,
                "status": current_status,
                "account_id": account_id,
                **capabilities_info,
                "detail": (
                    "Stripe Connect is ready for onboarding."
                    if connect_enabled
                    else "Stripe Connect onboarding is pending platform Connect activation."
                ),
            }
        )


class StripeConnectOnboardView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from django.conf import settings
        from bookings import stripe_gateway
        from core.intl_data import normalize_country_code

        if request.user.is_staff or request.user.role == User.Role.ADMIN or not getattr(request.user, "has_provider_record", False):
            return Response({"detail": "Only accounts with provider capabilities can access Stripe Connect onboarding."}, status=status.HTTP_403_FORBIDDEN)

        if not getattr(settings, "STRIPE_CONNECT_ENABLED", False) or not stripe_gateway.is_configured():
            return Response(
                {
                    "detail": "Stripe Connect is not yet activated in this environment. Enable STRIPE_CONNECT_ENABLED with valid Stripe credentials."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        country = normalize_country_code(str(request.data.get("country") or ""))
        if not country:
            pp_existing = ProviderPayoutProfile.objects.filter(user=request.user).first()
            country = normalize_country_code(pp_existing.payout_country if pp_existing else "") or "GB"

        eligibility = get_country_payout_options(country)
        connect_option = next((m for m in eligibility.get("methods", []) if m.get("method") == "STRIPE_CONNECT"), None)
        if not connect_option or not connect_option.get("available"):
            return Response(
                {"detail": f"Stripe Connect is not supported for country {country} on this UK platform account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        umrah_profile = getattr(request.user, "provider_profile", None)
        pp, _ = ProviderPayoutProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "provider": umrah_profile,
                "payout_country": country,
                "method": ProviderPayoutProfile.Method.STRIPE_CONNECT,
            },
        )
        if not pp.payout_country:
            pp.payout_country = country
        if pp.method != ProviderPayoutProfile.Method.STRIPE_CONNECT:
            pp.method = ProviderPayoutProfile.Method.STRIPE_CONNECT

        if not pp.stripe_connect_account_id:
            acct = stripe_gateway.create_connect_account(
                email=request.user.email,
                country=country,
                user_id=request.user.id,
            )
            pp.stripe_connect_account_id = str(acct.get("id") or "")
            pp.stripe_connect_status = ProviderPayoutProfile.ConnectStatus.ONBOARDING_INCOMPLETE

        pp.save(update_fields=["payout_country", "method", "stripe_connect_account_id", "stripe_connect_status", "updated_at"])

        frontend_base = getattr(settings, "FRONTEND_BASE_URL", "http://localhost:3000").rstrip("/")
        return_url = str(request.data.get("return_url") or f"{frontend_base}/settings?tab=payout&connect=return")
        refresh_url = str(request.data.get("refresh_url") or f"{frontend_base}/settings?tab=payout&connect=refresh")

        link = stripe_gateway.create_connect_account_link(
            account_id=pp.stripe_connect_account_id,
            refresh_url=refresh_url,
            return_url=return_url,
            link_type="account_onboarding",
        )
        return Response(
            {
                "url": link.get("url"),
                "account_id": pp.stripe_connect_account_id,
                "status": pp.stripe_connect_status,
            }
        )


class StripeConnectLoginLinkView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from django.conf import settings
        from bookings import stripe_gateway

        if not getattr(settings, "STRIPE_CONNECT_ENABLED", False) or not stripe_gateway.is_configured():
            return Response(
                {"detail": "Stripe Connect is not yet activated in this environment."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        pp = ProviderPayoutProfile.objects.filter(user=request.user).first()
        if not pp or not pp.stripe_connect_account_id:
            return Response({"detail": "No connected Stripe account found."}, status=status.HTTP_404_NOT_FOUND)
        link = stripe_gateway.create_connect_login_link(account_id=pp.stripe_connect_account_id)
        return Response({"url": link.get("url")})


class StripeConnectWebhookView(APIView):
    permission_classes = []
    authentication_classes = []

    def post(self, request):
        from django.conf import settings
        from bookings import stripe_gateway
        from core.models import WithdrawalRequest

        sig = request.META.get("HTTP_STRIPE_SIGNATURE", "")
        secret = getattr(settings, "STRIPE_CONNECT_WEBHOOK_SECRET", "") or getattr(settings, "STRIPE_WEBHOOK_SECRET", "")
        try:
            event = stripe_gateway.construct_event(payload=request.body, signature_header=sig, secret=secret)
        except stripe_gateway.StripeError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        event_type = str(event.get("type") or "")
        obj = ((event.get("data") or {}).get("object") or {})
        account_id = str(event.get("account") or obj.get("id") or "")

        if event_type == "account.updated" and account_id:
            pp = ProviderPayoutProfile.objects.filter(stripe_connect_account_id=account_id).first()
            if pp:
                derived_status, _ = stripe_gateway.derive_connect_status(obj)
                if derived_status != pp.stripe_connect_status:
                    pp.stripe_connect_status = derived_status
                    pp.save(update_fields=["stripe_connect_status", "updated_at"])

        elif event_type == "transfer.reversed":
            transfer_id = str(obj.get("id") or "")
            if transfer_id:
                WithdrawalRequest.objects.filter(stripe_transfer_id=transfer_id).update(
                    stripe_transfer_status="REVERSED"
                )

        elif event_type in {"payout.paid", "payout.failed", "payout.canceled"} and account_id:
            payout_status_map = {
                "payout.paid": "PAID",
                "payout.failed": "FAILED",
                "payout.canceled": "FAILED",
            }
            new_payout_status = payout_status_map[event_type]
            WithdrawalRequest.objects.filter(
                provider__payout_profile__stripe_connect_account_id=account_id,
                stripe_transfer_status="TRANSFERRED",
                stripe_payout_status__in=["", "PENDING", "IN_TRANSIT"],
            ).update(stripe_payout_status=new_payout_status)

        return Response({"received": True, "event_type": event_type})


class ProviderPayoutProfileMeView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_payout_profile(self, user):
        profile = ProviderPayoutProfile.objects.filter(user=user).first()
        if profile is not None:
            return profile
        umrah_profile = getattr(user, "provider_profile", None)
        if umrah_profile is not None:
            profile = ProviderPayoutProfile.objects.filter(provider=umrah_profile).first()
            if profile is not None and profile.user_id is None:
                profile.user = user
                profile.save(update_fields=["user", "updated_at"])
            return profile
        return None

    def get(self, request):
        if request.user.is_staff or request.user.role == User.Role.ADMIN or not getattr(request.user, "has_provider_record", False):
            return Response({"detail": "Only accounts with provider capabilities can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

        payout_profile = self._get_payout_profile(request.user)
        if payout_profile is None:
            return Response({"detail": "Payout profile not configured yet."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProviderPayoutProfileSerializer(payout_profile).data)

    def patch(self, request):
        if request.user.is_staff or request.user.role == User.Role.ADMIN or not getattr(request.user, "has_provider_record", False):
            return Response({"detail": "Only accounts with provider capabilities can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

        umrah_profile = getattr(request.user, "provider_profile", None)
        payout_profile = self._get_payout_profile(request.user)
        if payout_profile is None:
            payout_profile, _ = ProviderPayoutProfile.objects.get_or_create(
                user=request.user,
                defaults={
                    "provider": umrah_profile,
                    "method": ProviderPayoutProfile.Method.SAUDI_BANK,
                },
            )
        serializer = ProviderPayoutProfileSerializer(payout_profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        save_kwargs = {"user": request.user}
        if umrah_profile is not None:
            save_kwargs["provider"] = umrah_profile
        serializer.save(**save_kwargs)
        return Response(serializer.data)


class PayoutLedgerViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = PayoutLedgerSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = PayoutLedger.objects.select_related(
            "provider",
            "provider__user",
            "booking",
            "approved_by",
            "paid_by",
        )
        user = self.request.user

        if user.is_staff or user.role == User.Role.ADMIN:
            scoped = queryset
        else:
            scoped = queryset.filter(provider__user=user)

        status_filter = self.request.query_params.get("status")
        if status_filter:
            scoped = scoped.filter(status=status_filter.upper())

        provider_id = self.request.query_params.get("provider")
        if provider_id and (user.is_staff or user.role == User.Role.ADMIN):
            scoped = scoped.filter(provider_id=provider_id)

        return scoped.order_by("-created_at")

    @action(detail=False, methods=["post"], permission_classes=[IsAuthenticated, IsPlatformAdmin])
    def sync_from_bookings(self, request):
        booking_ids = request.data.get("booking_ids") or []
        if not isinstance(booking_ids, list) or not booking_ids:
            raise ValidationError("Provide non-empty booking_ids array.")

        synced = 0
        for booking in Booking.objects.select_related("provider", "provider__user").filter(id__in=booking_ids):
            sync_payout_ledger_for_booking(booking=booking, actor=request.user)
            synced += 1

        return Response({"detail": "Payout sync completed.", "synced": synced})

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsPlatformAdmin])
    def approve(self, request, pk=None):
        payout = self.get_object()
        serializer = PayoutActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        note = serializer.validated_data.get("admin_note", "")

        if payout.status not in {PayoutLedger.Status.PENDING, PayoutLedger.Status.FAILED}:
            raise ValidationError("Only pending or failed payouts can be approved.")
        validate_payout_approval_preconditions(booking=payout.booking)

        payout.status = PayoutLedger.Status.APPROVED
        payout.admin_note = note
        payout.approved_by = request.user
        payout.approved_at = timezone.now()
        payout.save(update_fields=["status", "admin_note", "approved_by", "approved_at", "updated_at"])
        return Response(self.get_serializer(payout).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsPlatformAdmin])
    def mark_paid(self, request, pk=None):
        payout = self.get_object()
        serializer = PayoutActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        note = serializer.validated_data.get("admin_note", "")

        if payout.status != PayoutLedger.Status.APPROVED:
            raise ValidationError("Only approved payouts can be marked as paid.")
        if not payout.approved_at:
            raise ValidationError("Payout must have an approval timestamp before marking as paid.")

        earliest_payout_at = payout.approved_at + timezone.timedelta(hours=24)
        if timezone.now() < earliest_payout_at:
            raise ValidationError(
                "Payout anti-fraud hold is active. Mark paid only after 24 hours from approval."
            )

        payout.status = PayoutLedger.Status.PAID
        payout.admin_note = note
        payout.payout_date = timezone.now()
        payout.paid_by = request.user
        payout.paid_at = timezone.now()
        payout.save(update_fields=["status", "admin_note", "payout_date", "paid_by", "paid_at", "updated_at"])
        return Response(self.get_serializer(payout).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsPlatformAdmin])
    def mark_failed(self, request, pk=None):
        payout = self.get_object()
        serializer = PayoutActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        note = serializer.validated_data.get("admin_note", "")

        if payout.status == PayoutLedger.Status.PAID:
            raise ValidationError("Paid payouts cannot be marked as failed.")

        payout.status = PayoutLedger.Status.FAILED
        payout.admin_note = note
        payout.save(update_fields=["status", "admin_note", "updated_at"])
        return Response(self.get_serializer(payout).data)


class AdminProviderPayoutProfilesViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]
    serializer_class = ProviderPayoutProfileSerializer

    def get_queryset(self):
        queryset = ProviderPayoutProfile.objects.select_related("provider", "provider__user")
        method = self.request.query_params.get("method")
        if method:
            queryset = queryset.filter(method=method.upper())

        query = self.request.query_params.get("query")
        if query:
            queryset = queryset.filter(
                Q(provider__professional_name__icontains=query)
                | Q(provider__user__username__icontains=query)
                | Q(provider__user__email__icontains=query)
            )
        return queryset.order_by("-updated_at")
