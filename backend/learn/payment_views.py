from decimal import Decimal

from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.models import Division, WithdrawalRequest
from core.permissions import IsApprovedTeacherWith2FA

from .booking_models import LessonBooking
from .bookings_service import BookingError, expire_overdue_bookings
from .package_models import PackagePurchase
from .payments_service import (
    initiate_booking_checkout,
    initiate_package_checkout,
    open_learn_dispute,
    process_learn_settlements,
    request_teacher_withdrawal,
    verify_learn_checkout_session,
)


class CheckoutInitSerializer(serializers.Serializer):
    payment_method = serializers.ChoiceField(choices=["CARD", "APPLE_PAY"], required=False, default="CARD")


class CheckoutVerifySerializer(serializers.Serializer):
    session_id = serializers.CharField(max_length=160)


class OpenDisputeSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=5, max_length=2000)


class WithdrawalCreateSerializer(serializers.Serializer):
    amount_usd = serializers.DecimalField(max_digits=10, decimal_places=2)
    payout_method = serializers.CharField(max_length=40, required=False, default="BANK_TRANSFER")


class BookingCheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        booking = get_object_or_404(
            LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student"),
            pk=pk,
        )
        serializer = CheckoutInitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payload = initiate_booking_checkout(
                booking=booking,
                student=request.user,
                payment_method=serializer.validated_data["payment_method"],
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(payload)


class PackageCheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        pkg = get_object_or_404(
            PackagePurchase.objects.select_related("teacher", "teacher__membership__user", "student"),
            pk=pk,
        )
        serializer = CheckoutInitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payload = initiate_package_checkout(
                package=pkg,
                student=request.user,
                payment_method=serializer.validated_data["payment_method"],
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(payload)


class LearnCheckoutVerifyView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CheckoutVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = verify_learn_checkout_session(
                session_id=serializer.validated_data["session_id"],
                user=request.user,
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(result)


class BookingDisputeCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        booking = get_object_or_404(
            LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student"),
            pk=pk,
        )
        serializer = OpenDisputeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            dispute = open_learn_dispute(
                booking=booking,
                student=request.user,
                reason=serializer.validated_data["reason"],
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(
            {
                "id": dispute.id,
                "booking_id": booking.id,
                "reason": dispute.reason,
                "opened_at": dispute.opened_at,
            },
            status=status.HTTP_201_CREATED,
        )


class TeacherWithdrawalListCreateView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def get(self, request):
        rows = WithdrawalRequest.objects.filter(provider=request.user, division=Division.LEARN).order_by("-created_at")
        return Response(
            {
                "live_payouts_enabled": getattr(settings, "LINK_LEARN_LIVE_PAYOUTS_ENABLED", False),
                "min_withdrawal_usd": str(getattr(settings, "LINK_LEARN_MIN_WITHDRAWAL_USD", "25.00")),
                "results": [
                    {
                        "id": r.id,
                        "amount_usd": str(r.amount),
                        "currency": r.currency,
                        "status": r.status,
                        "payout_method": r.payout_method,
                        "created_at": r.created_at,
                    }
                    for r in rows
                ],
            }
        )

    def post(self, request):
        serializer = WithdrawalCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            wr = request_teacher_withdrawal(
                teacher_user=request.user,
                amount_usd=Decimal(serializer.validated_data["amount_usd"]),
                payout_method=serializer.validated_data["payout_method"],
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(
            {
                "id": wr.id,
                "amount_usd": str(wr.amount),
                "currency": wr.currency,
                "status": wr.status,
                "live_payouts_enabled": getattr(settings, "LINK_LEARN_LIVE_PAYOUTS_ENABLED", False),
                "created_at": wr.created_at,
            },
            status=status.HTTP_201_CREATED,
        )


def _is_authorized_cron_or_staff(request) -> bool:
    if getattr(request.user, "is_authenticated", False) and getattr(request.user, "is_staff", False):
        return True
    configured = getattr(settings, "LINK_LEARN_CRON_SECRET", "")
    provided = request.headers.get("X-Learn-Cron-Secret", "")
    return bool(configured and provided and configured == provided)


class InternalExpireOverdueView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not _is_authorized_cron_or_staff(request):
            return Response({"detail": "Unauthorized."}, status=status.HTTP_403_FORBIDDEN)
        count = expire_overdue_bookings()
        return Response({"expired_count": count})


class InternalReleaseSettlementsView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not _is_authorized_cron_or_staff(request):
            return Response({"detail": "Unauthorized."}, status=status.HTTP_403_FORBIDDEN)
        count = process_learn_settlements()
        return Response({"released_count": count})
