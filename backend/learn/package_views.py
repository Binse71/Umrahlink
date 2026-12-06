from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .booking_serializers import LessonBookingSerializer
from .bookings_service import BookingError
from .models import LessonOffer
from .package_models import PackagePurchase
from .packages_service import (
    activate_direct_package_by_teacher,
    book_lesson_with_package,
    cancel_package_and_refund,
    create_package_purchase,
    get_package_balances,
)


class PackagePurchaseSerializer(serializers.ModelSerializer):
    teacher_id = serializers.IntegerField(source="teacher.id", read_only=True)
    teacher_name = serializers.SerializerMethodField()
    balances = serializers.SerializerMethodField()

    class Meta:
        model = PackagePurchase
        fields = [
            "id",
            "student_id",
            "teacher_id",
            "teacher_name",
            "offer_id",
            "status",
            "payment_status",
            "pricing_policy_version",
            "total_lessons",
            "duration_minutes",
            "currency",
            "original_package_price_usd",
            "original_standard_unit_price_usd",
            "per_lesson_value_usd",
            "final_lesson_adjustment_usd",
            "platform_fee_rate",
            "prior_deductions_usd",
            "refunded_amount_usd",
            "offer_title_snapshot",
            "balances",
            "purchased_at",
            "created_at",
            "updated_at",
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.display_name or obj.teacher.user.get_full_name() or obj.teacher.user.email

    def get_balances(self, obj):
        return get_package_balances(obj)


class PackageCreateSerializer(serializers.Serializer):
    offer_id = serializers.IntegerField()
    idempotency_key = serializers.CharField(max_length=128, required=False, allow_blank=True, default="")


class PackageBookLessonSerializer(serializers.Serializer):
    start_utc = serializers.DateTimeField()
    student_timezone = serializers.CharField(max_length=64, required=False, default="UTC")
    learning_goal = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    is_child_learner = serializers.BooleanField(required=False, default=False)
    learner_display_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    idempotency_key = serializers.CharField(max_length=128, required=False, allow_blank=True, default="")


class PackageCancelSerializer(serializers.Serializer):
    termination_type = serializers.ChoiceField(
        choices=["VOLUNTARY", "TEACHER_TERMINATION"],
        required=False,
        default="VOLUNTARY",
    )


class StudentPackageListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = (
            PackagePurchase.objects.filter(student=request.user)
            .select_related("teacher", "teacher__membership__user", "offer")
            .prefetch_related("entitlement_entries")
        )
        return Response(PackagePurchaseSerializer(qs, many=True).data)

    def post(self, request):
        serializer = PackageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        offer = get_object_or_404(
            LessonOffer.objects.select_related("teacher", "teacher__membership__user"),
            pk=serializer.validated_data["offer_id"],
        )
        try:
            pkg = create_package_purchase(
                student=request.user,
                offer=offer,
                idempotency_key=serializer.validated_data.get("idempotency_key") or None,
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(PackagePurchaseSerializer(pkg).data, status=status.HTTP_201_CREATED)


class PackageDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        pkg = get_object_or_404(
            PackagePurchase.objects.select_related("teacher", "teacher__membership__user", "offer")
            .prefetch_related("entitlement_entries"),
            pk=pk,
        )
        if pkg.student_id != request.user.id and pkg.teacher.user_id != request.user.id and not getattr(request.user, "is_staff", False):
            return Response({"detail": "You do not have access to this package."}, status=status.HTTP_403_FORBIDDEN)
        return Response(PackagePurchaseSerializer(pkg).data)


class PackageBookLessonView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        pkg = get_object_or_404(
            PackagePurchase.objects.select_related("teacher", "teacher__membership__user", "offer", "offer__category"),
            pk=pk,
        )
        serializer = PackageBookLessonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            booking = book_lesson_with_package(
                package=pkg,
                student=request.user,
                start_utc=data["start_utc"],
                student_timezone=data.get("student_timezone", "UTC"),
                learning_goal=data.get("learning_goal", ""),
                is_child_learner=data.get("is_child_learner", False),
                learner_display_name=data.get("learner_display_name", ""),
                idempotency_key=data.get("idempotency_key") or None,
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(LessonBookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class PackageCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        pkg = get_object_or_404(
            PackagePurchase.objects.select_related("teacher", "teacher__membership__user", "offer"),
            pk=pk,
        )
        serializer = PackageCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        termination_type = serializer.validated_data["termination_type"]
        if termination_type == "TEACHER_TERMINATION" and request.user.id != pkg.teacher.user_id and not getattr(request.user, "is_staff", False):
            return Response(
                {"detail": "Only the teacher or staff can initiate a teacher termination refund."},
                status=status.HTTP_403_FORBIDDEN,
            )
        try:
            updated, refund_amount = cancel_package_and_refund(
                package=pkg,
                actor=request.user,
                termination_type=termination_type,
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        payload = PackagePurchaseSerializer(updated).data
        payload["refund_amount_usd"] = str(refund_amount)
        return Response(payload)


class TeacherPackageListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = (
            PackagePurchase.objects.filter(teacher__membership__user=request.user)
            .select_related("teacher", "teacher__membership__user", "offer")
            .order_by("-created_at")
        )
        return Response(PackagePurchaseSerializer(qs, many=True).data)


class TeacherPackageActivateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        pkg = get_object_or_404(
            PackagePurchase.objects.select_related("teacher", "teacher__membership__user", "offer"),
            pk=pk,
        )
        try:
            updated = activate_direct_package_by_teacher(
                pkg,
                teacher_user=request.user,
                note=str(request.data.get("note") or ""),
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(PackagePurchaseSerializer(updated).data)
