from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsApprovedTeacherWith2FA

from .booking_models import LessonBooking
from .bookings_service import BookingError
from .meet_models import TeacherGoogleAuth
from .meet_service import (
    build_google_oauth_url,
    connect_google_oauth_code,
    disconnect_google_auth,
    get_classroom_payload,
    is_google_oauth_available_for_teacher,
    provision_google_calendar_meet,
    set_manual_meet_link,
)
from .models import TeacherProfile


class MeetLinkSerializer(serializers.Serializer):
    meet_url = serializers.URLField(max_length=500, required=False, allow_blank=True, default="")
    use_google_calendar = serializers.BooleanField(required=False, default=False)


class GoogleConnectCodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    state = serializers.CharField(max_length=256, required=False, allow_blank=True, default="")


class TeacherGoogleStatusView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def get(self, request):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        auth = TeacherGoogleAuth.objects.filter(teacher=teacher).first()
        return Response(
            {
                "oauth_configured": is_google_oauth_available_for_teacher(teacher),
                "is_connected": bool(auth and auth.is_connected),
                "google_email": auth.google_email if auth else "",
                "connected_at": auth.connected_at if (auth and auth.is_connected) else None,
            }
        )


class TeacherGoogleConnectView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def post(self, request):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        serializer = GoogleConnectCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = serializer.validated_data.get("code", "").strip()
        state = serializer.validated_data.get("state", "").strip()
        try:
            if not code:
                url = build_google_oauth_url(teacher)
                return Response({"authorization_url": url})
            auth = connect_google_oauth_code(teacher=teacher, code=code, state=state)
            return Response(
                {
                    "is_connected": auth.is_connected,
                    "google_email": auth.google_email,
                    "connected_at": auth.connected_at,
                }
            )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)


class TeacherGoogleDisconnectView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def post(self, request):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        auth = disconnect_google_auth(teacher)
        return Response({"is_connected": auth.is_connected})


class BookingMeetLinkView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def post(self, request, pk: int):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        booking = get_object_or_404(
            LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student"),
            pk=pk,
            teacher=teacher,
        )
        serializer = MeetLinkSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            if serializer.validated_data.get("use_google_calendar"):
                meeting = provision_google_calendar_meet(booking=booking, teacher_user=request.user)
            else:
                meeting = set_manual_meet_link(
                    booking=booking,
                    teacher_user=request.user,
                    meet_url=serializer.validated_data.get("meet_url", ""),
                )
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(
            {
                "booking_id": booking.id,
                "provider": meeting.provider,
                "status": meeting.status,
                "meet_url": meeting.meet_url,
            }
        )


class BookingClassroomView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        booking = get_object_or_404(
            LessonBooking.objects.select_related(
                "teacher",
                "teacher__membership__user",
                "student",
                "meeting",
                "attendance_evidence",
            ),
            pk=pk,
        )
        try:
            payload = get_classroom_payload(booking=booking, user=request.user)
        except BookingError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(payload)
