from django.contrib.auth import get_user_model
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.tokens import default_token_generator
from django.db.models import Q
from django.conf import settings
from django.utils import timezone
from django.utils.http import urlsafe_base64_encode
from django.utils.encoding import force_bytes
from rest_framework.authtoken.models import Token
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from notifications.services import notify_user

from .models import ProviderProfile
from .permissions import IsPlatformAdmin
from .serializers import (
    CustomerRegisterSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProviderProfileSerializer,
    ProviderRegisterSerializer,
    UserSerializer,
)

User = get_user_model()


def auth_payload(user):
    token, _ = Token.objects.get_or_create(user=user)
    return {
        "token": token.key,
        "user": UserSerializer(user).data,
    }


def notify_admins_about_registration(*, registered_user: User):
    admin_users = User.objects.filter(
        Q(is_superuser=True) | Q(is_staff=True) | Q(role=User.Role.ADMIN),
        is_active=True,
    ).exclude(id=registered_user.id)

    role_label = "provider" if registered_user.role == User.Role.PROVIDER else "customer"
    for admin_user in admin_users:
        notify_user(
            user=admin_user,
            title="Someone registered",
            body=f"New {role_label} registered: {registered_user.username} ({registered_user.email}).",
            metadata={
                "source": "registration_alert",
                "registered_user_id": registered_user.id,
                "registered_user_role": registered_user.role,
                "registered_user_email": registered_user.email,
            },
        )


class RegisterCustomerView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "signup"

    def post(self, request):
        serializer = CustomerRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        notify_user(
            user=user,
            title="Welcome to Umrah Link",
            body="Your customer account is ready. You can now explore services and book with confidence.",
            metadata={"source": "register_customer", "role": user.role},
        )
        notify_admins_about_registration(registered_user=user)
        return Response(auth_payload(user), status=status.HTTP_201_CREATED)


class RegisterProviderView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "signup"

    def post(self, request):
        serializer = ProviderRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        notify_user(
            user=user,
            title="Welcome to Umrah Link",
            body="Your provider account has been created and submitted for review. We will notify you after verification.",
            metadata={"source": "register_provider", "role": user.role},
        )
        notify_admins_about_registration(registered_user=user)
        return Response(auth_payload(user), status=status.HTTP_201_CREATED)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        user = request.user
        allowed_fields = ("first_name", "last_name", "phone_number")
        updated_fields = []
        for field in allowed_fields:
            if field in request.data:
                val = str(request.data.get(field) or "").strip()
                setattr(user, field, val)
                updated_fields.append(field)
        if updated_fields:
            updated_fields.append("updated_at")
            user.save(update_fields=updated_fields)
        return Response(UserSerializer(user).data)


class ProviderProfileMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.is_staff or request.user.role == User.Role.ADMIN:
            return Response({"detail": "Staff accounts do not hold provider profiles."}, status=status.HTTP_403_FORBIDDEN)
        profile = getattr(request.user, "provider_profile", None)
        if profile is None:
            return Response({"detail": "Provider profile not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProviderProfileSerializer(profile, context={"request": request}).data)

    def patch(self, request):
        if request.user.is_staff or request.user.role == User.Role.ADMIN:
            return Response({"detail": "Staff accounts do not hold provider profiles."}, status=status.HTTP_403_FORBIDDEN)
        profile = getattr(request.user, "provider_profile", None)
        if profile is None:
            return Response({"detail": "Provider profile not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = ProviderProfileSerializer(profile, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class RegisterUnifiedView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = CustomerRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        requested_mode = str(request.data.get("workspace_mode") or "").strip().upper()
        if requested_mode == User.WorkspaceMode.PROVIDER:
            user.active_workspace_mode = User.WorkspaceMode.PROVIDER
            user.save(update_fields=["active_workspace_mode", "updated_at"])
        login(request, user)
        return Response(auth_payload(user), status=status.HTTP_201_CREATED)


class WorkspaceModeView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        if request.user.is_staff or request.user.role == User.Role.ADMIN:
            return Response({"detail": "Staff accounts cannot switch public workspace modes."}, status=status.HTTP_403_FORBIDDEN)
        mode = str(request.data.get("active_workspace_mode") or "").strip().upper()
        if mode not in (User.WorkspaceMode.CUSTOMER, User.WorkspaceMode.PROVIDER):
            return Response({"detail": "Workspace mode must be CUSTOMER or PROVIDER."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.active_workspace_mode = mode
        request.user.save(update_fields=["active_workspace_mode", "updated_at"])
        return Response(UserSerializer(request.user).data)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"
    expected_role = None

    def validate_role(self, authenticated_user):
        # Standard accounts (CUSTOMER/PROVIDER) are unified; only block staff/admin from public-only portals if needed.
        if self.expected_role and (authenticated_user.is_staff or authenticated_user.role == User.Role.ADMIN):
            return Response(
                {"detail": "Staff accounts must sign in through the private staff portal."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return None

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        credential = serializer.validated_data["username_or_email"]
        password = serializer.validated_data["password"]

        user = User.objects.filter(email__iexact=credential).first()
        username = user.username if user else credential
        authenticated_user = authenticate(request, username=username, password=password)

        if not authenticated_user:
            return Response({"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED)
        if authenticated_user.is_banned or not authenticated_user.is_active:
            return Response({"detail": "Account is blocked."}, status=status.HTTP_403_FORBIDDEN)
        role_error = self.validate_role(authenticated_user)
        if role_error:
            return role_error

        login(request, authenticated_user)
        return Response(auth_payload(authenticated_user))


class CustomerLoginView(LoginView):
    expected_role = User.Role.CUSTOMER


class ProviderLoginView(LoginView):
    expected_role = User.Role.PROVIDER


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        logout(request)
        return Response({"detail": "Signed out successfully."}, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            frontend_base_url = getattr(settings, "FRONTEND_BASE_URL", "").strip().rstrip("/")
            reset_url = f"{frontend_base_url}/password/reset?uid={uid}&token={token}" if frontend_base_url else ""
            body = (
                "We received a request to reset your Umrah Link password.\n\n"
                f"Use this link to set a new password: {reset_url}\n\n"
                "If you did not request this, you can safely ignore this email."
            )
            notify_user(
                user=user,
                title="Reset your Umrah Link password",
                body=body,
                metadata={"source": "password_reset_request"},
            )

        return Response(
            {"detail": "If an account exists for that email, a password reset link has been sent."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data["user"]
        new_password = serializer.validated_data["new_password"]
        user.set_password(new_password)
        user.save(update_fields=["password", "updated_at"])
        Token.objects.filter(user=user).delete()

        notify_user(
            user=user,
            title="Your password was changed",
            body="Your Umrah Link password has been reset successfully.",
            metadata={"source": "password_reset_confirm"},
        )
        return Response({"detail": "Password reset successful. You can now sign in."}, status=status.HTTP_200_OK)


class ProviderModerationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]
    serializer_class = ProviderProfileSerializer

    def get_queryset(self):
        queryset = ProviderProfile.objects.select_related("user", "payout_profile").all()
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(verification_status=status_filter.upper())
        return queryset.order_by("-created_at")

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        profile = self.get_object()
        profile.verification_status = ProviderProfile.VerificationStatus.APPROVED
        profile.is_accepting_bookings = True
        profile.approved_at = timezone.now()
        profile.approved_by = request.user
        profile.rejected_reason = ""
        profile.save(update_fields=[
            "verification_status",
            "is_accepting_bookings",
            "approved_at",
            "approved_by",
            "rejected_reason",
            "updated_at",
        ])
        notify_user(
            user=profile.user,
            title="Provider profile approved",
            body="Your provider account is approved. You can now receive bookings.",
            event_type="ADMIN_APPROVAL",
            actor=request.user,
        )
        return Response(self.get_serializer(profile).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        profile = self.get_object()
        reason = request.data.get("reason", "")
        profile.verification_status = ProviderProfile.VerificationStatus.REJECTED
        profile.is_accepting_bookings = False
        profile.rejected_reason = reason
        profile.save(update_fields=["verification_status", "is_accepting_bookings", "rejected_reason", "updated_at"])
        notify_user(
            user=profile.user,
            title="Provider profile rejected",
            body=f"Your provider profile was rejected. {reason}".strip(),
            event_type="ADMIN_REJECTION",
            actor=request.user,
        )
        return Response(self.get_serializer(profile).data)

    @action(detail=True, methods=["post"])
    def ban_user(self, request, pk=None):
        profile = self.get_object()
        profile.user.is_banned = True
        profile.user.is_active = False
        profile.user.save(update_fields=["is_banned", "is_active", "updated_at"])
        notify_user(
            user=profile.user,
            title="Account banned",
            body="Your account has been banned by platform administration.",
            event_type="ADMIN_BAN",
            actor=request.user,
        )
        return Response({"detail": "Provider account banned."})


class UserModerationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]
    serializer_class = UserSerializer

    def get_queryset(self):
        queryset = User.objects.all()
        role_filter = self.request.query_params.get("role")
        banned_filter = self.request.query_params.get("banned")

        if role_filter:
            queryset = queryset.filter(role=role_filter.upper())
        if banned_filter == "1":
            queryset = queryset.filter(is_banned=True)
        if banned_filter == "0":
            queryset = queryset.filter(is_banned=False)
        return queryset.order_by("-date_joined")

    @action(detail=True, methods=["post"])
    def ban(self, request, pk=None):
        user = self.get_object()
        if user.is_superuser:
            return Response({"detail": "Cannot ban a superuser."}, status=status.HTTP_400_BAD_REQUEST)
        user.is_banned = True
        user.is_active = False
        user.save(update_fields=["is_banned", "is_active", "updated_at"])
        notify_user(
            user=user,
            title="Account banned",
            body="Your account has been banned by platform administration.",
            event_type="ADMIN_BAN",
            actor=request.user,
        )
        return Response(self.get_serializer(user).data)

    @action(detail=True, methods=["post"])
    def unban(self, request, pk=None):
        user = self.get_object()
        user.is_banned = False
        user.is_active = True
        user.save(update_fields=["is_banned", "is_active", "updated_at"])
        notify_user(
            user=user,
            title="Account reactivated",
            body="Your account has been reactivated by platform administration.",
            event_type="ADMIN_UNBAN",
            actor=request.user,
        )
        return Response(self.get_serializer(user).data)
