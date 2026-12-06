from rest_framework.permissions import BasePermission

from accounts.models import User


class IsProviderUser(BasePermission):
    message = "Only accounts with Umrah provider capabilities can perform this action."

    def has_permission(self, request, _view):
        user = request.user
        if not (user and user.is_authenticated) or user.is_staff or user.role == User.Role.ADMIN:
            return False
        return bool(getattr(user, "has_provider_record", False) or user.role == User.Role.PROVIDER)


class CanManageOwnService(BasePermission):
    message = "You can only manage your own services."

    def has_object_permission(self, request, _view, obj):
        user = request.user
        if user.is_staff or user.role == User.Role.ADMIN:
            return True
        return obj.provider.user_id == user.id
