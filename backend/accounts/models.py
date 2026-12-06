from django.contrib.auth.models import AbstractUser
from django.db import models

from umrah_link.storage import get_media_storage


class User(AbstractUser):
    class Role(models.TextChoices):
        CUSTOMER = "CUSTOMER", "Customer"
        PROVIDER = "PROVIDER", "Provider"
        ADMIN = "ADMIN", "Admin"

    class WorkspaceMode(models.TextChoices):
        CUSTOMER = "CUSTOMER", "Customer Mode"
        PROVIDER = "PROVIDER", "Provider Mode"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER)
    active_workspace_mode = models.CharField(
        max_length=20,
        choices=WorkspaceMode.choices,
        default=WorkspaceMode.CUSTOMER,
    )
    phone_number = models.CharField(max_length=30, blank=True)
    is_banned = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    REQUIRED_FIELDS = ["email"]

    @property
    def is_staff_account(self) -> bool:
        return bool(self.is_staff or self.role == self.Role.ADMIN)

    @property
    def has_customer_capability(self) -> bool:
        return bool(self.is_authenticated and not self.is_staff_account and not self.is_banned)

    @property
    def has_provider_record(self) -> bool:
        if self.is_staff_account:
            return False
        if self.role == self.Role.PROVIDER:
            return True
        if self.division_memberships.exists():
            return True
        return hasattr(self, "provider_profile")

    def approved_provider_divisions(self) -> list[str]:
        if self.is_staff_account:
            return []
        return list(
            self.division_memberships.filter(status="APPROVED").values_list("division", flat=True)
        )

    def __str__(self) -> str:
        return f"{self.username} ({self.role})"


class CustomerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="customer_profile")
    preferred_languages = models.JSONField(default=list, blank=True)
    country = models.CharField(max_length=80, blank=True)
    city = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"CustomerProfile<{self.user.email}>"


class ProviderProfile(models.Model):
    class VerificationStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        SUSPENDED = "SUSPENDED", "Suspended"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="provider_profile")
    professional_name = models.CharField(max_length=140)
    bio = models.TextField(blank=True)
    city = models.CharField(max_length=80, blank=True)
    base_locations = models.JSONField(default=list, blank=True)
    supported_languages = models.JSONField(default=list, blank=True)
    profile_photo = models.FileField(
        upload_to="providers/profile/%Y/%m/%d",
        storage=get_media_storage,
        blank=True,
        null=True,
    )
    years_experience = models.PositiveIntegerField(default=0)
    credentials_summary = models.TextField(blank=True)
    applied_services = models.JSONField(default=list, blank=True)
    approved_services = models.JSONField(default=list, blank=True)
    gender = models.CharField(max_length=12, blank=True)
    country = models.CharField(max_length=80, blank=True)
    phone_contact = models.CharField(max_length=40, blank=True)
    umrah_badal_experience = models.TextField(blank=True)
    umrah_badal_video_acknowledged = models.BooleanField(default=False)
    ziyarah_experience = models.TextField(blank=True)
    assistant_experience = models.TextField(blank=True)
    is_accepting_bookings = models.BooleanField(default=False)
    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
    )
    rating_average = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    total_reviews = models.PositiveIntegerField(default=0)
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_provider_profiles",
    )
    rejected_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"ProviderProfile<{self.professional_name}>"

    @property
    def is_verified(self) -> bool:
        return self.verification_status == self.VerificationStatus.APPROVED
