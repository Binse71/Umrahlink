from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import models

from accounts.models import ProviderProfile, User
from bookings.models import Booking


class ProviderPayoutProfile(models.Model):
    class Method(models.TextChoices):
        STRIPE_CONNECT = "STRIPE_CONNECT", "Stripe Connect"
        BANK_TRANSFER = "BANK_TRANSFER", "Bank Transfer"
        SAUDI_BANK = "SAUDI_BANK", "Saudi Bank"
        INTL_BANK = "INTL_BANK", "International Bank Transfer"
        MPESA = "MPESA", "M-Pesa"
        USDT = "USDT", "USDT"

    class ConnectStatus(models.TextChoices):
        NOT_CONNECTED = "NOT_CONNECTED", "Not Connected"
        ONBOARDING_INCOMPLETE = "ONBOARDING_INCOMPLETE", "Onboarding Incomplete"
        VERIFICATION_PENDING = "VERIFICATION_PENDING", "Verification Pending"
        INFO_REQUIRED = "INFO_REQUIRED", "Additional Information Required"
        CONNECTED = "CONNECTED", "Connected"
        PAYOUTS_RESTRICTED = "PAYOUTS_RESTRICTED", "Payouts Restricted"

    class UsdtNetwork(models.TextChoices):
        TRC20 = "TRC20", "TRC20"
        ERC20 = "ERC20", "ERC20"

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="payout_profile",
        null=True,
        blank=True,
    )
    provider = models.OneToOneField(
        ProviderProfile,
        on_delete=models.CASCADE,
        related_name="payout_profile",
        null=True,
        blank=True,
    )
    payout_country = models.CharField(max_length=80, blank=True, default="")
    method = models.CharField(max_length=20, choices=Method.choices)

    bank_account_name = models.CharField(max_length=160, blank=True)
    bank_name = models.CharField(max_length=160, blank=True)
    saudi_iban = models.CharField(max_length=34, blank=True)
    bank_account_number = models.CharField(max_length=40, blank=True)
    iban = models.CharField(max_length=34, blank=True)
    swift_bic = models.CharField(max_length=16, blank=True)
    routing_number = models.CharField(max_length=20, blank=True)
    sort_code = models.CharField(max_length=12, blank=True)
    branch_code = models.CharField(max_length=20, blank=True)
    ifsc_code = models.CharField(max_length=16, blank=True)
    bank_account_type = models.CharField(max_length=24, blank=True)

    mpesa_full_name = models.CharField(max_length=160, blank=True)
    mpesa_phone = models.CharField(max_length=20, blank=True)

    usdt_network = models.CharField(max_length=10, choices=UsdtNetwork.choices, blank=True)
    usdt_wallet_address = models.CharField(max_length=255, blank=True)

    stripe_connect_account_id = models.CharField(max_length=80, blank=True)
    stripe_connect_status = models.CharField(
        max_length=30,
        choices=ConnectStatus.choices,
        default=ConnectStatus.NOT_CONNECTED,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"ProviderPayoutProfile<{self.provider_id}:{self.method}>"

    def clean(self):
        method = (self.method or "").strip()

        if method == self.Method.SAUDI_BANK:
            if not self.bank_account_name.strip():
                raise ValidationError({"bank_account_name": "Bank account name is required."})
            if not self.bank_name.strip():
                raise ValidationError({"bank_name": "Bank name is required."})
            iban = (self.saudi_iban or "").replace(" ", "").upper()
            if not iban.startswith("SA"):
                raise ValidationError({"saudi_iban": "Saudi IBAN must start with SA."})
            if len(iban) < 15 or len(iban) > 34:
                raise ValidationError({"saudi_iban": "Saudi IBAN length is invalid."})

        elif method == self.Method.MPESA:
            if not self.mpesa_full_name.strip():
                raise ValidationError({"mpesa_full_name": "M-Pesa full name is required."})
            phone = (self.mpesa_phone or "").replace(" ", "")
            if not phone.startswith("+254") or len(phone) < 13:
                raise ValidationError({"mpesa_phone": "M-Pesa phone must be a Kenya number starting with +254."})

        elif method == self.Method.USDT:
            if self.usdt_network not in {self.UsdtNetwork.TRC20, self.UsdtNetwork.ERC20}:
                raise ValidationError({"usdt_network": "USDT network must be TRC20 or ERC20."})
            if not self.usdt_wallet_address.strip():
                raise ValidationError({"usdt_wallet_address": "USDT wallet address is required."})

        elif method in {self.Method.BANK_TRANSFER, self.Method.INTL_BANK}:
            if not self.bank_account_name.strip():
                raise ValidationError({"bank_account_name": "Bank account name is required."})
            if not self.bank_name.strip():
                raise ValidationError({"bank_name": "Bank name is required."})

        elif method == self.Method.STRIPE_CONNECT:
            pass

        else:
            raise ValidationError({"method": "Unsupported payout method."})


class PayoutLedger(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        PAID = "PAID", "Paid"
        FAILED = "FAILED", "Failed"

    provider = models.ForeignKey(ProviderProfile, on_delete=models.CASCADE, related_name="payout_ledger")
    booking = models.OneToOneField(Booking, on_delete=models.CASCADE, related_name="payout_ledger")

    gross_amount = models.DecimalField(max_digits=10, decimal_places=2)
    platform_fee = models.DecimalField(max_digits=10, decimal_places=2)
    net_amount = models.DecimalField(max_digits=10, decimal_places=2)

    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    payout_method = models.CharField(max_length=20, choices=ProviderPayoutProfile.Method.choices, blank=True)
    payout_details_snapshot = models.JSONField(default=dict, blank=True)

    payout_date = models.DateTimeField(null=True, blank=True)
    admin_note = models.TextField(blank=True)

    approved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="payouts_approved",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    paid_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="payouts_paid",
    )
    paid_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"PayoutLedger<booking={self.booking_id}, status={self.status}>"

    def clean(self):
        if self.booking.provider_id != self.provider_id:
            raise ValidationError("Payout provider must match booking provider.")

        if self.net_amount != (Decimal(str(self.gross_amount or "0")) - Decimal(str(self.platform_fee or "0"))).quantize(
            Decimal("0.01")
        ):
            raise ValidationError("Net amount must equal gross amount minus platform fee.")


class PayoutCountryConfig(models.Model):
    class Availability(models.TextChoices):
        AVAILABLE = "AVAILABLE", "Available"
        UNAVAILABLE = "UNAVAILABLE", "Unavailable"
        PENDING_CONFIG = "PENDING_CONFIG", "Pending configuration"
        SUSPENDED = "SUSPENDED", "Temporarily suspended"

    country_code = models.CharField(max_length=2, unique=True)
    bank_transfer_status = models.CharField(
        max_length=20, choices=Availability.choices, default=Availability.UNAVAILABLE
    )
    bank_required_fields = models.JSONField(default=list, blank=True)
    mpesa_status = models.CharField(
        max_length=20, choices=Availability.choices, default=Availability.UNAVAILABLE
    )
    mpesa_operator = models.CharField(max_length=80, blank=True)
    mpesa_calling_code = models.CharField(max_length=10, blank=True)
    usdt_status = models.CharField(
        max_length=20, choices=Availability.choices, default=Availability.UNAVAILABLE
    )
    usdt_networks = models.JSONField(default=list, blank=True)
    stripe_connect_status = models.CharField(
        max_length=20, choices=Availability.choices, default=Availability.UNAVAILABLE
    )
    operational_notes = models.TextField(blank=True)
    updated_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="updated_payout_countries",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["country_code"]

    def __str__(self) -> str:
        return f"PayoutCountryConfig<{self.country_code}>"
