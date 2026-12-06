from rest_framework.permissions import BasePermission

from accounts.models import User
from core.models import Division, ProviderMembership


class IsStaffAdmin(BasePermission):
    message = "Only authorized staff administrators can perform this action."

    def has_permission(self, request, _view):
        user = request.user
        return bool(user and user.is_authenticated and (user.is_staff or user.role == User.Role.ADMIN))


class IsStaffWithVerified2FA(BasePermission):
    message = "Staff administrators must have two-factor authentication enabled."

    def has_permission(self, request, _view):
        user = request.user
        if not (user and user.is_authenticated and (user.is_staff or user.role == User.Role.ADMIN)):
            return False
        cfg = getattr(user, "two_factor_config", None)
        return bool(cfg and cfg.is_enabled)


class IsStandardAccount(BasePermission):
    message = "Only standard user accounts can perform this action."

    def has_permission(self, request, _view):
        user = request.user
        return bool(user and user.is_authenticated and not user.is_staff and user.role != User.Role.ADMIN)


class IsProviderAccount(BasePermission):
    message = "Only standard user accounts with provider capabilities can perform this action."

    def has_permission(self, request, _view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.is_staff or user.role == User.Role.ADMIN:
            return False
        return bool(getattr(user, "has_provider_record", False) or user.role == User.Role.PROVIDER)


class IsApprovedTeacherWith2FA(BasePermission):
    message = "Only approved Link Learn teachers with verified 2FA can perform this action."

    def has_permission(self, request, _view):
        user = request.user
        if not (user and user.is_authenticated) or user.is_staff or user.role == User.Role.ADMIN:
            return False
        has_membership = ProviderMembership.objects.filter(
            user=user,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        ).exists()
        if not has_membership:
            return False
        cfg = getattr(user, "two_factor_config", None)
        return bool(cfg and cfg.is_enabled)
