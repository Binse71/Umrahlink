from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsApprovedTeacherWith2FA

from .booking_models import LessonBooking, LessonRescheduleRequest
from .booking_serializers import (
    BookingActionReasonSerializer,
    LessonBookingCreateSerializer,
    LessonBookingSerializer,
    LessonRescheduleRequestSerializer,
    RescheduleRequestCreateSerializer,
    RescheduleRespondSerializer,
    TeacherRespondBookingSerializer,
)
from .bookings_service import (
    BookingError,
    cancel_lesson_booking,
    confirm_lesson_completion,
    create_lesson_booking,
    expire_overdue_bookings,
    record_lesson_checkin,
    report_lesson_noshow,
    request_lesson_reschedule,
    respond_lesson_reschedule,
    teacher_respond_booking,
)
from .models import LessonOffer, TeacherProfile


def _booking_error_response(exc: BookingError) -> Response:
    return Response({"detail": str(exc)}, status=exc.status_code)


def _get_participant_booking(pk: int, user) -> LessonBooking:
    booking = get_object_or_404(
        LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student", "offer", "category")
        .prefetch_related("reschedule_requests", "status_events")
        .select_related("attendance_evidence"),
        pk=pk,
    )
    if booking.student_id != user.id and booking.teacher.user_id != user.id and not getattr(user, "is_staff", False):
        from rest_framework.exceptions import PermissionDenied

        raise PermissionDenied("You do not have access to this booking.")
    return booking


class StudentBookingListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        expire_overdue_bookings(student=request.user)
        qs = (
            LessonBooking.objects.filter(student=request.user)
            .select_related("teacher", "teacher__membership__user", "student", "offer", "category", "attendance_evidence")
            .prefetch_related("reschedule_requests", "status_events")
        )
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(booking_status=status_filter.upper())
        return Response(LessonBookingSerializer(qs, many=True).data)

    def post(self, request):
        serializer = LessonBookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        offer = get_object_or_404(
            LessonOffer.objects.select_related("teacher", "teacher__membership__user", "category"),
            pk=data["offer_id"],
        )
        try:
            booking = create_lesson_booking(
                student=request.user,
                offer=offer,
                start_utc=data["start_utc"],
                student_timezone=data.get("student_timezone", "UTC"),
                learning_goal=data.get("learning_goal", ""),
                is_child_learner=data.get("is_child_learner", False),
                learner_display_name=data.get("learner_display_name", ""),
                idempotency_key=data.get("idempotency_key") or None,
            )
        except BookingError as exc:
            return _booking_error_response(exc)
        return Response(LessonBookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BookingDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        booking = _get_participant_booking(pk, request.user)
        expire_overdue_bookings(teacher=booking.teacher, student=booking.student)
        booking.refresh_from_db()
        return Response(LessonBookingSerializer(booking).data)


class BookingCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        booking = _get_participant_booking(pk, request.user)
        serializer = BookingActionReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            updated, refund_calc = cancel_lesson_booking(
                booking=booking,
                actor=request.user,
                reason=serializer.validated_data.get("reason", ""),
            )
        except BookingError as exc:
            return _booking_error_response(exc)
        payload = LessonBookingSerializer(updated).data
        payload["refund_calculation"] = {k: str(v) for k, v in refund_calc.items()}
        return Response(payload)


class BookingRescheduleCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        booking = _get_participant_booking(pk, request.user)
        serializer = RescheduleRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            req = request_lesson_reschedule(
                booking=booking,
                actor=request.user,
                proposed_start_utc=serializer.validated_data["proposed_start_utc"],
                reason=serializer.validated_data.get("reason", ""),
            )
        except BookingError as exc:
            return _booking_error_response(exc)
        return Response(LessonRescheduleRequestSerializer(req).data, status=status.HTTP_201_CREATED)


class RescheduleRespondView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        reschedule_req = get_object_or_404(
            LessonRescheduleRequest.objects.select_related("booking", "booking__teacher", "booking__teacher__membership__user", "booking__student"),
            pk=pk,
        )
        serializer = RescheduleRespondSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            updated = respond_lesson_reschedule(
                reschedule_req=reschedule_req,
                actor=request.user,
                accept=serializer.validated_data["accept"],
            )
        except BookingError as exc:
            return _booking_error_response(exc)
        return Response(LessonRescheduleRequestSerializer(updated).data)


class BookingCheckInView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        booking = _get_participant_booking(pk, request.user)
        try:
            record_lesson_checkin(booking=booking, actor=request.user)
        except BookingError as exc:
            return _booking_error_response(exc)
        booking.refresh_from_db()
        return Response(LessonBookingSerializer(booking).data)


class BookingNoShowReportView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        booking = _get_participant_booking(pk, request.user)
        serializer = BookingActionReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            updated = report_lesson_noshow(
                booking=booking,
                actor=request.user,
                reason=serializer.validated_data.get("reason", ""),
            )
        except BookingError as exc:
            return _booking_error_response(exc)
        return Response(LessonBookingSerializer(updated).data)


class TeacherBookingListView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def get(self, request):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        expire_overdue_bookings(teacher=teacher)
        qs = (
            LessonBooking.objects.filter(teacher=teacher)
            .select_related("teacher", "teacher__membership__user", "student", "offer", "category", "attendance_evidence")
            .prefetch_related("reschedule_requests", "status_events")
        )
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(booking_status=status_filter.upper())
        return Response(LessonBookingSerializer(qs, many=True).data)


class TeacherBookingRespondView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def post(self, request, pk: int):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        booking = get_object_or_404(LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student"), pk=pk, teacher=teacher)
        serializer = TeacherRespondBookingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            updated = teacher_respond_booking(
                booking=booking,
                teacher_user=request.user,
                accept=serializer.validated_data["accept"],
                reason=serializer.validated_data.get("reason", ""),
            )
        except BookingError as exc:
            return _booking_error_response(exc)
        return Response(LessonBookingSerializer(updated).data)


class TeacherBookingCompleteView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def post(self, request, pk: int):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        booking = get_object_or_404(LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student"), pk=pk, teacher=teacher)
        try:
            updated = confirm_lesson_completion(booking=booking, teacher_user=request.user)
        except BookingError as exc:
            return _booking_error_response(exc)
        return Response(LessonBookingSerializer(updated).data)
