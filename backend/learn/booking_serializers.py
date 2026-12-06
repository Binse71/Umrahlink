from rest_framework import serializers

from .booking_models import (
    BookingStatusEvent,
    LessonAttendanceEvidence,
    LessonBooking,
    LessonRescheduleRequest,
)


class BookingStatusEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookingStatusEvent
        fields = [
            "id",
            "actor_role",
            "from_booking_status",
            "to_booking_status",
            "from_delivery_status",
            "to_delivery_status",
            "reason",
            "metadata",
            "created_at",
        ]


class LessonAttendanceEvidenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = LessonAttendanceEvidence
        fields = [
            "teacher_checked_in_at",
            "student_checked_in_at",
            "teacher_join_clicked_at",
            "student_join_clicked_at",
            "teacher_confirmed_completion_at",
            "no_show_reported_role",
            "no_show_reported_at",
            "no_show_reason",
        ]


class LessonRescheduleRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = LessonRescheduleRequest
        fields = [
            "id",
            "booking_id",
            "requested_by_role",
            "previous_start_utc",
            "previous_end_utc",
            "proposed_start_utc",
            "proposed_end_utc",
            "reason",
            "is_late_request",
            "preserves_cancellation_lock",
            "status",
            "expires_at",
            "responded_at",
            "created_at",
        ]


class LessonBookingSerializer(serializers.ModelSerializer):
    teacher_id = serializers.IntegerField(source="teacher.id", read_only=True)
    teacher_name = serializers.SerializerMethodField()
    student_id = serializers.IntegerField(source="student.id", read_only=True)
    student_name = serializers.SerializerMethodField()
    category_slug = serializers.CharField(source="category.slug", read_only=True, default="")
    category_name = serializers.CharField(source="category.name_en", read_only=True, default="")
    attendance_evidence = LessonAttendanceEvidenceSerializer(read_only=True)
    reschedule_requests = LessonRescheduleRequestSerializer(many=True, read_only=True)
    status_events = BookingStatusEventSerializer(many=True, read_only=True)

    class Meta:
        model = LessonBooking
        fields = [
            "id",
            "student_id",
            "student_name",
            "teacher_id",
            "teacher_name",
            "offer_id",
            "category_slug",
            "category_name",
            "booking_status",
            "delivery_status",
            "payment_status",
            "pricing_policy_version",
            "settlement_status",
            "dispute_status",
            "start_utc",
            "end_utc",
            "duration_minutes",
            "student_timezone",
            "teacher_timezone",
            "acceptance_deadline_at",
            "payment_deadline_at",
            "confirmed_at",
            "teacher_confirmed_at",
            "settlement_eligible_at",
            "dispute_window_ends_at",
            "cancelled_at",
            "completed_at",
            "is_trial",
            "is_child_learner",
            "learner_display_name",
            "learning_goal",
            "cancellation_reason",
            "cancelled_by_role",
            "late_reschedule_cancellation_lock",
            "reschedule_count",
            "currency",
            "offer_title_snapshot",
            "gross_amount_usd",
            "platform_fee_rate",
            "platform_fee_usd",
            "teacher_share_usd",
            "processing_fee_model",
            "refunded_amount_usd",
            "attendance_evidence",
            "reschedule_requests",
            "status_events",
            "created_at",
            "updated_at",
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.display_name or obj.teacher.user.get_full_name() or obj.teacher.user.email

    def get_student_name(self, obj):
        return obj.student.get_full_name() or obj.student.email


class LessonBookingCreateSerializer(serializers.Serializer):
    offer_id = serializers.IntegerField()
    start_utc = serializers.DateTimeField()
    student_timezone = serializers.CharField(max_length=64, required=False, default="UTC")
    learning_goal = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    is_child_learner = serializers.BooleanField(required=False, default=False)
    learner_display_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    idempotency_key = serializers.CharField(max_length=128, required=False, allow_blank=True, default="")


class TeacherRespondBookingSerializer(serializers.Serializer):
    accept = serializers.BooleanField()
    reason = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class BookingActionReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class RescheduleRequestCreateSerializer(serializers.Serializer):
    proposed_start_utc = serializers.DateTimeField()
    reason = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class RescheduleRespondSerializer(serializers.Serializer):
    accept = serializers.BooleanField()
