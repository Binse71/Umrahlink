from rest_framework import serializers

from .models import (
    Division,
    LedgerEntry,
    PrivateDocument,
    ProviderMembership,
    SecurityAuditEvent,
    VerificationSubmission,
    WithdrawalRequest,
)


class ProviderMembershipSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProviderMembership
        fields = (
            "id",
            "user",
            "division",
            "status",
            "verified_at",
            "rejection_reason",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "user", "status", "verified_at", "rejection_reason", "created_at", "updated_at")


class VerificationSubmissionSerializer(serializers.ModelSerializer):
    division = serializers.CharField(source="membership.division", read_only=True)

    class Meta:
        model = VerificationSubmission
        fields = (
            "id",
            "membership",
            "division",
            "document",
            "status",
            "notes",
            "review_notes",
            "decision_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "status", "review_notes", "decision_at", "created_at", "updated_at")


class PrivateDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrivateDocument
        fields = (
            "id",
            "division",
            "category",
            "original_filename",
            "content_type",
            "size_bytes",
            "sha256_checksum",
            "created_at",
        )
        read_only_fields = fields


class LedgerEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = LedgerEntry
        fields = (
            "id",
            "provider",
            "division",
            "order_reference",
            "entry_type",
            "balance_bucket",
            "amount",
            "currency",
            "idempotency_key",
            "metadata",
            "created_at",
        )
        read_only_fields = fields


class WithdrawalRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = WithdrawalRequest
        fields = (
            "id",
            "provider",
            "division",
            "amount",
            "currency",
            "status",
            "idempotency_key",
            "payout_method",
            "admin_note",
            "reviewed_at",
            "paid_at",
            "created_at",
        )
        read_only_fields = (
            "id",
            "provider",
            "status",
            "admin_note",
            "reviewed_at",
            "paid_at",
            "created_at",
        )

    def validate_division(self, value):
        if value not in Division.values:
            raise serializers.ValidationError("Invalid division.")
        return value


class SecurityAuditEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = SecurityAuditEvent
        fields = ("id", "actor", "action", "target_type", "target_id", "ip_address", "metadata", "created_at")
        read_only_fields = fields
