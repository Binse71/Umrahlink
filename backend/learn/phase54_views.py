from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone as dj_timezone
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.notifications import notify_division_event

from .booking_models import BookingStatus, LessonBooking
from .models import TeacherProfile
from .phase54_models import LearnerProfile, LearnMessage, LearnReview


class LearnerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = LearnerProfile
        fields = [
            "id",
            "display_name",
            "age_group",
            "birth_year",
            "guardian_consent_accepted",
            "guardian_consent_at",
            "learning_notes",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "guardian_consent_at", "created_at"]

    def validate(self, attrs):
        age_group = attrs.get("age_group", LearnerProfile.AgeGroup.ADULT)
        if age_group == LearnerProfile.AgeGroup.CHILD and not attrs.get("guardian_consent_accepted"):
            raise serializers.ValidationError(
                {"guardian_consent_accepted": "Parent/guardian consent is required for child learner profiles."}
            )
        return attrs


class LearnReviewCreateSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class LearnMessageCreateSerializer(serializers.Serializer):
    body = serializers.CharField(min_length=1, max_length=2000)


class LearnerProfileListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = LearnerProfile.objects.filter(parent_user=request.user, is_active=True)
        return Response(LearnerProfileSerializer(qs, many=True).data)

    def post(self, request):
        serializer = LearnerProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        consent_at = dj_timezone.now() if serializer.validated_data.get("guardian_consent_accepted") else None
        profile = serializer.save(parent_user=request.user, guardian_consent_at=consent_at)
        return Response(LearnerProfileSerializer(profile).data, status=status.HTTP_201_CREATED)


class LearnerProfileDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk: int):
        profile = get_object_or_404(LearnerProfile, pk=pk, parent_user=request.user)
        profile.is_active = False
        profile.save(update_fields=["is_active", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class BookingReviewCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        booking = get_object_or_404(
            LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student"),
            pk=pk,
        )
        if booking.student_id != request.user.id:
            return Response({"detail": "Only the booking student can submit a review."}, status=status.HTTP_403_FORBIDDEN)
        if booking.booking_status != BookingStatus.COMPLETED:
            return Response(
                {"detail": "Verified reviews can only be submitted after lesson completion."},
                status=status.HTTP_409_CONFLICT,
            )
        if LearnReview.objects.filter(booking=booking).exists():
            return Response({"detail": "You have already reviewed this lesson."}, status=status.HTTP_409_CONFLICT)

        serializer = LearnReviewCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            review = LearnReview.objects.create(
                booking=booking,
                student=request.user,
                teacher=booking.teacher,
                rating=serializer.validated_data["rating"],
                comment=serializer.validated_data["comment"],
            )
            agg = LearnReview.objects.filter(teacher=booking.teacher).aggregate(
                avg=Avg("rating"), cnt=Count("id")
            )
            teacher = TeacherProfile.objects.select_for_update().get(pk=booking.teacher_id)
            teacher.total_reviews = int(agg["cnt"] or 0)
            teacher.rating_average = Decimal(str(round(float(agg["avg"] or 0), 2))) if teacher.total_reviews else None
            teacher.save(update_fields=["total_reviews", "rating_average", "updated_at"])

        return Response(
            {
                "id": review.id,
                "booking_id": booking.id,
                "rating": review.rating,
                "comment": review.comment,
                "created_at": review.created_at,
            },
            status=status.HTTP_201_CREATED,
        )


class PublicTeacherReviewsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk: int):
        teacher = get_object_or_404(TeacherProfile, pk=pk, application_status="APPROVED", is_discoverable=True)
        reviews = LearnReview.objects.filter(teacher=teacher).select_related("student")[:50]
        return Response(
            {
                "rating_average": str(teacher.rating_average) if teacher.rating_average is not None else None,
                "total_reviews": teacher.total_reviews,
                "results": [
                    {
                        "id": r.id,
                        "student_first_name": r.student.first_name or "Student",
                        "rating": r.rating,
                        "comment": r.comment,
                        "created_at": r.created_at,
                    }
                    for r in reviews
                ],
            }
        )


class BookingMessageListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_booking(self, pk: int, user):
        booking = get_object_or_404(
            LessonBooking.objects.select_related("teacher", "teacher__membership__user", "student"),
            pk=pk,
        )
        if user.id not in (booking.student_id, booking.teacher.user_id):
            return None
        return booking

    def get(self, request, pk: int):
        booking = self._get_booking(pk, request.user)
        if not booking:
            return Response({"detail": "Only lesson participants can view messages."}, status=status.HTTP_403_FORBIDDEN)
        msgs = booking.messages.select_related("sender")
        return Response(
            [
                {
                    "id": m.id,
                    "sender_id": m.sender_id,
                    "sender_role": "TEACHER" if m.sender_id == booking.teacher.user_id else "STUDENT",
                    "body": m.body,
                    "created_at": m.created_at,
                }
                for m in msgs
            ]
        )

    def post(self, request, pk: int):
        booking = self._get_booking(pk, request.user)
        if not booking:
            return Response({"detail": "Only lesson participants can send messages."}, status=status.HTTP_403_FORBIDDEN)
        if booking.booking_status in (BookingStatus.REJECTED, BookingStatus.EXPIRED):
            return Response({"detail": "Messaging is closed for this booking."}, status=status.HTTP_409_CONFLICT)

        serializer = LearnMessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        msg = LearnMessage.objects.create(
            booking=booking,
            sender=request.user,
            body=serializer.validated_data["body"],
        )
        recipient = booking.teacher.user if request.user.id == booking.student_id else booking.student
        notify_division_event(
            user=recipient,
            division="LEARN",
            event_category="LESSON_MESSAGE",
            title="New lesson message",
            body=f"New message on {booking.offer_title_snapshot}.",
            actor=request.user,
            extra_metadata={"booking_id": booking.id},
        )
        return Response(
            {
                "id": msg.id,
                "sender_id": msg.sender_id,
                "sender_role": "TEACHER" if msg.sender_id == booking.teacher.user_id else "STUDENT",
                "body": msg.body,
                "created_at": msg.created_at,
            },
            status=status.HTTP_201_CREATED,
        )
