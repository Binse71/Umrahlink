from django.contrib.auth import get_user_model
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone as dj_timezone
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.models import PrivateDocument
from core.notifications import notify_division_event
from core.permissions import IsApprovedTeacherWith2FA

from .booking_models import BookingStatus, LessonBooking
from .booking_serializers import LessonBookingSerializer
from .learning_models import (
    HomeworkAssignment,
    HomeworkSubmission,
    LearningGoal,
    LearningResource,
    LessonNote,
)
from .models import TeacherProfile
from .package_models import PackagePurchase
from .package_views import PackagePurchaseSerializer

User = get_user_model()


def _teacher_has_student_relationship(teacher: TeacherProfile, student_id: int) -> bool:
    return LessonBooking.objects.filter(
        teacher=teacher,
        student_id=student_id,
        booking_status__in=[BookingStatus.CONFIRMED, BookingStatus.COMPLETED],
    ).exists()


class LearningGoalSerializer(serializers.ModelSerializer):
    teacher_name = serializers.SerializerMethodField()

    class Meta:
        model = LearningGoal
        fields = [
            "id",
            "teacher_id",
            "teacher_name",
            "student_id",
            "learner_profile_id",
            "title",
            "description",
            "target_date",
            "progress_percent",
            "status",
            "created_at",
            "updated_at",
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.display_name


class LearningGoalWriteSerializer(serializers.Serializer):
    student_id = serializers.IntegerField()
    title = serializers.CharField(max_length=180)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    target_date = serializers.DateField(required=False, allow_null=True)
    progress_percent = serializers.IntegerField(min_value=0, max_value=100, required=False, default=0)


class LearningGoalUpdateSerializer(serializers.Serializer):
    progress_percent = serializers.IntegerField(min_value=0, max_value=100, required=False)
    status = serializers.ChoiceField(choices=LearningGoal.Status.choices, required=False)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class HomeworkSubmissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = HomeworkSubmission
        fields = [
            "id",
            "assignment_id",
            "submitted_by_id",
            "submission_text",
            "attachment_id",
            "teacher_feedback",
            "decision",
            "reviewed_at",
            "created_at",
        ]


class HomeworkAssignmentSerializer(serializers.ModelSerializer):
    teacher_name = serializers.SerializerMethodField()
    submissions = HomeworkSubmissionSerializer(many=True, read_only=True)

    class Meta:
        model = HomeworkAssignment
        fields = [
            "id",
            "teacher_id",
            "teacher_name",
            "student_id",
            "booking_id",
            "goal_id",
            "title",
            "instructions",
            "due_at",
            "status",
            "submissions",
            "created_at",
            "updated_at",
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.display_name


class HomeworkCreateSerializer(serializers.Serializer):
    student_id = serializers.IntegerField()
    booking_id = serializers.IntegerField(required=False, allow_null=True)
    goal_id = serializers.IntegerField(required=False, allow_null=True)
    title = serializers.CharField(max_length=180)
    instructions = serializers.CharField(max_length=4000)
    due_at = serializers.DateTimeField(required=False, allow_null=True)


class HomeworkSubmitSerializer(serializers.Serializer):
    submission_text = serializers.CharField(min_length=1, max_length=4000)
    attachment_id = serializers.UUIDField(required=False, allow_null=True)


class HomeworkReviewSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(
        choices=[HomeworkSubmission.Decision.APPROVED, HomeworkSubmission.Decision.REVISION_REQUESTED]
    )
    teacher_feedback = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class LessonNoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = LessonNote
        fields = ["id", "booking_id", "author_id", "content", "is_private_teacher_note", "created_at", "updated_at"]


class LessonNoteCreateSerializer(serializers.Serializer):
    content = serializers.CharField(min_length=1, max_length=4000)
    is_private_teacher_note = serializers.BooleanField(required=False, default=False)


class LearningResourceSerializer(serializers.ModelSerializer):
    teacher_name = serializers.SerializerMethodField()
    document_name = serializers.CharField(source="document.original_filename", read_only=True)

    class Meta:
        model = LearningResource
        fields = [
            "id",
            "teacher_id",
            "teacher_name",
            "student_id",
            "booking_id",
            "title",
            "description",
            "document_id",
            "document_name",
            "created_at",
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.display_name


class LearningResourceCreateSerializer(serializers.Serializer):
    student_id = serializers.IntegerField()
    booking_id = serializers.IntegerField(required=False, allow_null=True)
    title = serializers.CharField(max_length=180)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    document_id = serializers.UUIDField()


class StudentWorkspaceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookings = (
            LessonBooking.objects.filter(student=request.user)
            .select_related("teacher", "teacher__membership__user", "student", "offer", "category", "attendance_evidence")
            .prefetch_related("reschedule_requests", "status_events")
        )
        packages = (
            PackagePurchase.objects.filter(student=request.user)
            .select_related("teacher", "teacher__membership__user", "offer")
            .prefetch_related("entitlement_entries")
        )
        goals = LearningGoal.objects.filter(student=request.user).select_related("teacher")
        homework = (
            HomeworkAssignment.objects.filter(student=request.user)
            .select_related("teacher")
            .prefetch_related("submissions")
        )
        resources = LearningResource.objects.filter(student=request.user).select_related("teacher", "document")
        visible_notes = LessonNote.objects.filter(
            booking__student=request.user,
            is_private_teacher_note=False,
        ).select_related("booking")

        return Response(
            {
                "bookings": LessonBookingSerializer(bookings, many=True).data,
                "packages": PackagePurchaseSerializer(packages, many=True).data,
                "goals": LearningGoalSerializer(goals, many=True).data,
                "homework": HomeworkAssignmentSerializer(homework, many=True).data,
                "resources": LearningResourceSerializer(resources, many=True).data,
                "notes": LessonNoteSerializer(visible_notes, many=True).data,
            }
        )


class LearningGoalListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        teacher = TeacherProfile.objects.filter(membership__user=request.user).first()
        if teacher:
            qs = LearningGoal.objects.filter(Q(teacher=teacher) | Q(student=request.user)).select_related("teacher")
        else:
            qs = LearningGoal.objects.filter(student=request.user).select_related("teacher")
        return Response(LearningGoalSerializer(qs, many=True).data)

    def post(self, request):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        if not IsApprovedTeacherWith2FA().has_permission(request, self):
            return Response({"detail": "Approved teacher with 2FA required."}, status=status.HTTP_403_FORBIDDEN)
        serializer = LearningGoalWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if not _teacher_has_student_relationship(teacher, data["student_id"]):
            return Response(
                {"detail": "Goals can only be assigned to students with a confirmed or completed booking."},
                status=status.HTTP_403_FORBIDDEN,
            )
        student = get_object_or_404(User, pk=data["student_id"])
        goal = LearningGoal.objects.create(
            teacher=teacher,
            student=student,
            title=data["title"],
            description=data.get("description", ""),
            target_date=data.get("target_date"),
            progress_percent=data.get("progress_percent", 0),
        )
        return Response(LearningGoalSerializer(goal).data, status=status.HTTP_201_CREATED)


class LearningGoalDetailView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def patch(self, request, pk: int):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        goal = get_object_or_404(LearningGoal, pk=pk, teacher=teacher)
        serializer = LearningGoalUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        for field in ("progress_percent", "status", "description"):
            if field in serializer.validated_data:
                setattr(goal, field, serializer.validated_data[field])
        goal.save()
        return Response(LearningGoalSerializer(goal).data)


class HomeworkListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        teacher = TeacherProfile.objects.filter(membership__user=request.user).first()
        if teacher:
            qs = HomeworkAssignment.objects.filter(Q(teacher=teacher) | Q(student=request.user))
        else:
            qs = HomeworkAssignment.objects.filter(student=request.user)
        qs = qs.select_related("teacher").prefetch_related("submissions")
        return Response(HomeworkAssignmentSerializer(qs, many=True).data)

    def post(self, request):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        if not IsApprovedTeacherWith2FA().has_permission(request, self):
            return Response({"detail": "Approved teacher with 2FA required."}, status=status.HTTP_403_FORBIDDEN)
        serializer = HomeworkCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if not _teacher_has_student_relationship(teacher, data["student_id"]):
            return Response(
                {"detail": "Homework can only be assigned to students with a confirmed or completed booking."},
                status=status.HTTP_403_FORBIDDEN,
            )
        student = get_object_or_404(User, pk=data["student_id"])
        hw = HomeworkAssignment.objects.create(
            teacher=teacher,
            student=student,
            booking_id=data.get("booking_id"),
            goal_id=data.get("goal_id"),
            title=data["title"],
            instructions=data["instructions"],
            due_at=data.get("due_at"),
        )
        notify_division_event(
            user=student,
            division="LEARN",
            event_category="HOMEWORK_ASSIGNED",
            title="New homework assigned",
            body=f"{teacher.display_name} assigned: {hw.title}",
            actor=request.user,
            extra_metadata={"homework_id": hw.id},
        )
        return Response(HomeworkAssignmentSerializer(hw).data, status=status.HTTP_201_CREATED)


class HomeworkSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        hw = get_object_or_404(HomeworkAssignment.objects.select_related("teacher", "teacher__membership__user"), pk=pk)
        if hw.student_id != request.user.id:
            return Response({"detail": "Only the assigned student can submit homework."}, status=status.HTTP_403_FORBIDDEN)
        serializer = HomeworkSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        att_id = serializer.validated_data.get("attachment_id")
        attachment = None
        if att_id:
            attachment = get_object_or_404(PrivateDocument, pk=att_id, owner=request.user)
        sub = HomeworkSubmission.objects.create(
            assignment=hw,
            submitted_by=request.user,
            submission_text=serializer.validated_data["submission_text"],
            attachment=attachment,
        )
        hw.status = HomeworkAssignment.Status.SUBMITTED
        hw.save(update_fields=["status", "updated_at"])
        notify_division_event(
            user=hw.teacher.user,
            division="LEARN",
            event_category="HOMEWORK_SUBMITTED",
            title="Homework submitted",
            body=f"Submission received for {hw.title}.",
            actor=request.user,
            extra_metadata={"homework_id": hw.id, "submission_id": sub.id},
        )
        return Response(HomeworkSubmissionSerializer(sub).data, status=status.HTTP_201_CREATED)


class HomeworkReviewView(APIView):
    permission_classes = [IsApprovedTeacherWith2FA]

    def post(self, request, pk: int):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        hw = get_object_or_404(HomeworkAssignment, pk=pk, teacher=teacher)
        latest = hw.submissions.first()
        if not latest:
            return Response({"detail": "No student submission to review."}, status=status.HTTP_409_CONFLICT)
        serializer = HomeworkReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        decision = serializer.validated_data["decision"]
        latest.decision = decision
        latest.teacher_feedback = serializer.validated_data.get("teacher_feedback", "")
        latest.reviewed_at = dj_timezone.now()
        latest.save(update_fields=["decision", "teacher_feedback", "reviewed_at"])

        hw.status = (
            HomeworkAssignment.Status.APPROVED
            if decision == HomeworkSubmission.Decision.APPROVED
            else HomeworkAssignment.Status.REVISION_REQUESTED
        )
        hw.save(update_fields=["status", "updated_at"])
        return Response(HomeworkAssignmentSerializer(hw).data)


class BookingNoteListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        booking = get_object_or_404(LessonBooking.objects.select_related("teacher", "teacher__membership__user"), pk=pk)
        if request.user.id not in (booking.student_id, booking.teacher.user_id):
            return Response({"detail": "Only booking participants can access notes."}, status=status.HTTP_403_FORBIDDEN)
        qs = booking.notes.all()
        if request.user.id != booking.teacher.user_id:
            qs = qs.filter(is_private_teacher_note=False)
        return Response(LessonNoteSerializer(qs, many=True).data)

    def post(self, request, pk: int):
        booking = get_object_or_404(LessonBooking.objects.select_related("teacher", "teacher__membership__user"), pk=pk)
        if request.user.id != booking.teacher.user_id:
            return Response({"detail": "Only the assigned teacher can add lesson notes."}, status=status.HTTP_403_FORBIDDEN)
        serializer = LessonNoteCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        note = LessonNote.objects.create(
            booking=booking,
            author=request.user,
            content=serializer.validated_data["content"],
            is_private_teacher_note=serializer.validated_data["is_private_teacher_note"],
        )
        return Response(LessonNoteSerializer(note).data, status=status.HTTP_201_CREATED)


class LearningResourceListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        teacher = TeacherProfile.objects.filter(membership__user=request.user).first()
        if teacher:
            qs = LearningResource.objects.filter(Q(teacher=teacher) | Q(student=request.user))
        else:
            qs = LearningResource.objects.filter(student=request.user)
        return Response(LearningResourceSerializer(qs.select_related("teacher", "document"), many=True).data)

    def post(self, request):
        teacher = get_object_or_404(TeacherProfile, membership__user=request.user)
        if not IsApprovedTeacherWith2FA().has_permission(request, self):
            return Response({"detail": "Approved teacher with 2FA required."}, status=status.HTTP_403_FORBIDDEN)
        serializer = LearningResourceCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if not _teacher_has_student_relationship(teacher, data["student_id"]):
            return Response(
                {"detail": "Resources can only be shared with confirmed or completed booking students."},
                status=status.HTTP_403_FORBIDDEN,
            )
        doc = get_object_or_404(PrivateDocument, pk=data["document_id"], owner=request.user)
        student = get_object_or_404(User, pk=data["student_id"])
        res = LearningResource.objects.create(
            teacher=teacher,
            student=student,
            booking_id=data.get("booking_id"),
            title=data["title"],
            description=data.get("description", ""),
            document=doc,
        )
        return Response(LearningResourceSerializer(res).data, status=status.HTTP_201_CREATED)
