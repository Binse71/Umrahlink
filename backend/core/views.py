from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.http import FileResponse
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User

from .finance import (
    approve_withdrawal,
    get_provider_balances,
    reject_withdrawal,
    request_withdrawal,
)
from .models import (
    Division,
    DocumentAccessLog,
    LedgerEntry,
    PrivateDocument,
    ProviderMembership,
    SecurityAuditEvent,
    UserTwoFactorConfig,
    VerificationAuditEvent,
    VerificationSubmission,
    WithdrawalRequest,
)
from .permissions import IsProviderAccount, IsStaffAdmin, IsStaffWithVerified2FA
from .serializers import (
    LedgerEntrySerializer,
    PrivateDocumentSerializer,
    ProviderMembershipSerializer,
    SecurityAuditEventSerializer,
    VerificationSubmissionSerializer,
    WithdrawalRequestSerializer,
)
from .storage import (
    DEFAULT_SIGNED_URL_TTL_SECONDS,
    generate_r2_presigned_get,
    safe_download_filename,
    sign_document_download_token,
    validate_private_upload,
    verify_document_download_token,
)
from .totp import generate_totp_secret, verify_totp_with_step


def _client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


class ProviderMembershipViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = ProviderMembershipSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == User.Role.ADMIN:
            return ProviderMembership.objects.all()
        return ProviderMembership.objects.filter(user=user)

    def perform_create(self, serializer):
        if self.request.user.is_staff or self.request.user.role == User.Role.ADMIN:
            raise PermissionDenied("Staff accounts cannot hold public division memberships.")
        division = serializer.validated_data["division"]
        if ProviderMembership.objects.filter(user=self.request.user, division=division).exists():
            raise ValidationError("You already have a membership application for this division.")
        serializer.save(user=self.request.user, status=ProviderMembership.Status.PENDING)


class VerificationSubmissionViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = VerificationSubmissionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == User.Role.ADMIN:
            return VerificationSubmission.objects.select_related("membership", "document")
        return VerificationSubmission.objects.select_related("membership", "document").filter(membership__user=user)

    def perform_create(self, serializer):
        if self.request.user.is_staff or self.request.user.role == User.Role.ADMIN:
            raise PermissionDenied("Staff accounts cannot submit public provider verifications.")
        membership = serializer.validated_data["membership"]
        if membership.user_id != self.request.user.id:
            raise PermissionDenied("You can only submit verification for your own division membership.")
        document = serializer.validated_data.get("document")
        if document and document.owner_id != self.request.user.id:
            raise PermissionDenied("Verification document must belong to you.")
        serializer.save(status=ProviderMembership.Status.PENDING)

    def _staff_decide(self, request, pk, target_status: str):
        submission = self.get_object()
        note = str(request.data.get("review_notes") or request.data.get("note") or "").strip()
        with transaction.atomic():
            prev_status = submission.status
            submission.status = target_status
            submission.review_notes = note
            submission.reviewer = request.user
            submission.decision_at = timezone.now()
            submission.save(update_fields=["status", "review_notes", "reviewer", "decision_at", "updated_at"])

            membership = ProviderMembership.objects.select_for_update().get(id=submission.membership_id)
            membership.status = target_status
            if target_status == ProviderMembership.Status.APPROVED:
                membership.verified_at = timezone.now()
                membership.verified_by = request.user
                membership.rejection_reason = ""
            elif target_status in {ProviderMembership.Status.REJECTED, ProviderMembership.Status.SUSPENDED}:
                membership.rejection_reason = note
            membership.save()

            VerificationAuditEvent.objects.create(
                submission=submission,
                actor=request.user,
                from_status=prev_status,
                to_status=target_status,
                note=note,
            )
            SecurityAuditEvent.objects.create(
                actor=request.user,
                action=f"VERIFICATION_{target_status}",
                target_type="provider_membership",
                target_id=str(membership.id),
                ip_address=_client_ip(request),
                metadata={"division": membership.division},
            )
        return Response(self.get_serializer(submission).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStaffWithVerified2FA])
    def approve(self, request, pk=None):
        return self._staff_decide(request, pk, ProviderMembership.Status.APPROVED)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStaffWithVerified2FA])
    def reject(self, request, pk=None):
        return self._staff_decide(request, pk, ProviderMembership.Status.REJECTED)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStaffWithVerified2FA])
    def suspend(self, request, pk=None):
        return self._staff_decide(request, pk, ProviderMembership.Status.SUSPENDED)


class PrivateDocumentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = PrivateDocumentSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == User.Role.ADMIN:
            return PrivateDocument.objects.all()
        return PrivateDocument.objects.filter(owner=user) | PrivateDocument.objects.filter(allowed_users=user)

    def create(self, request):
        uploaded = request.FILES.get("file")
        division = str(request.data.get("division") or Division.UMRAH).strip().upper()
        category = str(request.data.get("category") or PrivateDocument.Category.VERIFICATION).strip().upper()
        if division not in Division.values:
            raise ValidationError({"division": "Invalid division."})
        if category not in PrivateDocument.Category.values:
            raise ValidationError({"category": "Invalid document category."})

        try:
            original_name, size_bytes, checksum = validate_private_upload(uploaded)
        except DjangoValidationError as exc:
            raise ValidationError({"file": exc.messages[0]})

        doc = PrivateDocument.objects.create(
            owner=request.user,
            division=division,
            category=category,
            file=uploaded,
            original_filename=original_name,
            content_type=str(getattr(uploaded, "content_type", "") or ""),
            size_bytes=size_bytes,
            sha256_checksum=checksum,
        )
        DocumentAccessLog.objects.create(
            document=doc,
            actor=request.user,
            action=DocumentAccessLog.Action.UPLOAD,
            ip_address=_client_ip(request),
        )
        return Response(PrivateDocumentSerializer(doc).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="download-url")
    def download_url(self, request, pk=None):
        doc = PrivateDocument.objects.filter(id=pk).first()
        if not doc or not doc.can_user_access(request.user):
            raise PermissionDenied("You are not authorized to access this document.")
        DocumentAccessLog.objects.create(
            document=doc,
            actor=request.user,
            action=DocumentAccessLog.Action.DOWNLOAD_URL,
            ip_address=_client_ip(request),
        )
        if getattr(settings, "USE_R2_STORAGE", False) and doc.file and doc.file.name:
            signed_url = generate_r2_presigned_get(
                bucket_name=settings.R2_PRIVATE_BUCKET,
                key=doc.file.name,
                expires_in=DEFAULT_SIGNED_URL_TTL_SECONDS,
                download_filename=doc.original_filename,
            )
            return Response({"download_url": signed_url, "expires_in_seconds": DEFAULT_SIGNED_URL_TTL_SECONDS})
        token = sign_document_download_token(document_id=str(doc.id), user_id=request.user.id)
        return Response({"download_url": f"/api/v2/documents/{doc.id}/download/?token={token}", "expires_in_seconds": DEFAULT_SIGNED_URL_TTL_SECONDS})

    @action(detail=True, methods=["get"], url_path="download")
    def download(self, request, pk=None):
        doc = PrivateDocument.objects.filter(id=pk).first()
        if not doc or not doc.can_user_access(request.user):
            raise PermissionDenied("You are not authorized to access this document.")
        token = str(request.query_params.get("token") or "").strip()
        if not token or not verify_document_download_token(token=token, document_id=str(doc.id), user_id=request.user.id):
            raise PermissionDenied("Invalid or expired download token.")
        DocumentAccessLog.objects.create(
            document=doc,
            actor=request.user,
            action=DocumentAccessLog.Action.DOWNLOAD,
            ip_address=_client_ip(request),
        )
        safe_name = safe_download_filename(doc.original_filename)
        response = FileResponse(doc.file.open("rb"), as_attachment=True, filename=safe_name)
        response["Content-Disposition"] = f'attachment; filename="{safe_name}"'
        response["X-Content-Type-Options"] = "nosniff"
        return response


class ProviderBalanceView(APIView):
    permission_classes = [IsAuthenticated, IsProviderAccount]

    def get(self, request):
        division = request.query_params.get("division")
        if division and division not in Division.values:
            raise ValidationError({"division": "Invalid division."})
        return Response({"division": division or "ALL", "balances": get_provider_balances(request.user, division=division)})


class LedgerEntryViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = LedgerEntrySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == User.Role.ADMIN:
            return LedgerEntry.objects.all()
        return LedgerEntry.objects.filter(provider=user)


class WithdrawalRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = WithdrawalRequestSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == User.Role.ADMIN:
            return WithdrawalRequest.objects.all()
        return WithdrawalRequest.objects.filter(provider=user)

    def create(self, request):
        if request.user.is_staff or request.user.role == User.Role.ADMIN:
            raise PermissionDenied("Staff accounts cannot request provider withdrawals.")
        division = str(request.data.get("division") or "").strip().upper()
        idempotency_key = str(request.data.get("idempotency_key") or "").strip()
        if not idempotency_key:
            raise ValidationError({"idempotency_key": "Idempotency key is required."})
        try:
            amount = Decimal(str(request.data.get("amount") or "0"))
        except Exception:
            raise ValidationError({"amount": "Invalid decimal amount."})

        try:
            withdrawal = request_withdrawal(
                provider=request.user,
                division=division,
                amount=amount,
                idempotency_key=idempotency_key,
                payout_method=str(request.data.get("payout_method") or ""),
            )
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages[0]})
        return Response(WithdrawalRequestSerializer(withdrawal).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStaffWithVerified2FA])
    def approve(self, request, pk=None):
        withdrawal = self.get_object()
        note = str(request.data.get("admin_note") or "").strip()
        try:
            updated = approve_withdrawal(withdrawal=withdrawal, staff_user=request.user, note=note)
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages[0]})
        return Response(WithdrawalRequestSerializer(updated).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsStaffWithVerified2FA])
    def reject(self, request, pk=None):
        withdrawal = self.get_object()
        note = str(request.data.get("admin_note") or "").strip()
        try:
            updated = reject_withdrawal(withdrawal=withdrawal, staff_user=request.user, note=note)
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages[0]})
        return Response(WithdrawalRequestSerializer(updated).data)


class TwoFactorStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cfg = getattr(request.user, "two_factor_config", None)
        mandatory = bool(request.user.is_staff or request.user.role == User.Role.ADMIN or (cfg and cfg.is_mandatory))
        return Response({"is_enabled": bool(cfg and cfg.is_enabled), "is_mandatory": mandatory})


class TwoFactorSetupView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        existing_cfg = getattr(request.user, "two_factor_config", None)
        if existing_cfg and existing_cfg.is_enabled:
            raise ValidationError({"detail": "2FA is already enabled for this account."})
        secret = generate_totp_secret()
        mandatory = bool(request.user.is_staff or request.user.role == User.Role.ADMIN)
        cfg, _ = UserTwoFactorConfig.objects.update_or_create(
            user=request.user,
            defaults={"secret_key": secret, "is_enabled": False, "is_mandatory": mandatory},
        )
        otpauth_uri = f"otpauth://totp/UmrahLink:{request.user.email}?secret={cfg.secret_key}&issuer=UmrahLink"
        return Response({"secret": cfg.secret_key, "otpauth_uri": otpauth_uri, "is_mandatory": cfg.is_mandatory})


class TwoFactorVerifyView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "auth"

    def post(self, request):
        code = str(request.data.get("code") or "")
        cfg = getattr(request.user, "two_factor_config", None)
        if not cfg:
            raise ValidationError({"detail": "2FA setup has not been initialized."})
        verified_step = verify_totp_with_step(
            cfg.secret_key,
            code,
            last_verified_step=cfg.last_verified_step,
        )
        if verified_step is None:
            raise ValidationError({"code": "Invalid or already-used 2FA verification code."})
        cfg.is_enabled = True
        cfg.verified_at = timezone.now()
        cfg.last_verified_step = verified_step
        recovery_codes = []
        if not cfg.recovery_codes_hashes:
            import hashlib
            import secrets

            hashes = []
            for _ in range(8):
                raw_code = f"{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
                recovery_codes.append(raw_code)
                hashes.append(hashlib.sha256(raw_code.encode("utf-8")).hexdigest())
            cfg.recovery_codes_hashes = hashes
        cfg.save(update_fields=["is_enabled", "verified_at", "last_verified_step", "recovery_codes_hashes", "updated_at"])
        SecurityAuditEvent.objects.create(
            actor=request.user,
            action="2FA_ENABLED",
            target_type="user",
            target_id=str(request.user.id),
            ip_address=_client_ip(request),
        )
        payload = {"detail": "Two-factor authentication enabled.", "is_enabled": True}
        if recovery_codes:
            payload["recovery_codes"] = recovery_codes
        return Response(payload)


class SessionRevokeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from rest_framework.authtoken.models import Token

        Token.objects.filter(user=request.user).delete()
        request.session.flush()
        SecurityAuditEvent.objects.create(
            actor=request.user,
            action="SESSION_REVOKED",
            target_type="user",
            target_id=str(request.user.id),
            ip_address=_client_ip(request),
        )
        return Response({"detail": "All active tokens and sessions revoked."})


class SecurityAuditEventViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = SecurityAuditEventSerializer
    permission_classes = [IsAuthenticated, IsStaffWithVerified2FA]
    queryset = SecurityAuditEvent.objects.all()
