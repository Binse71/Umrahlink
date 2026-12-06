from rest_framework.permissions import BasePermission

from accounts.models import User


class IsProviderUser(BasePermission):
    message = "Only accounts with provider capabilities can perform this action."

    def has_permission(self, request, _view):
        user = request.user
        if not (user and user.is_authenticated) or user.is_staff or user.role == User.Role.ADMIN:
            return False
        return bool(getattr(user, "has_provider_record", False) or user.role == User.Role.PROVIDER)


class IsPlatformAdmin(BasePermission):
    message = "Only platform admins can perform this action."

    def has_permission(self, request, _view):
        user = request.user
        return bool(user and user.is_authenticated and (user.is_staff or user.role == User.Role.ADMIN))
