from rest_framework import serializers
from django.utils import timezone

from core.intl_data import normalize_country_code
from .eligibility import (
    GENERIC_IBAN_RE,
    IN_IFSC_RE,
    KENYA_MPESA_RE,
    SWIFT_BIC_RE,
    UK_SORT_CODE_RE,
    US_ROUTING_RE,
    USDT_ERC20_RE,
    USDT_TRC20_RE,
    get_bank_schema_for_country,
    is_country_method_allowed,
    mask_sensitive_value,
    validate_saudi_iban_checksum,
)
from .models import PayoutCountryConfig, PayoutLedger, ProviderPayoutProfile


class ProviderPayoutProfileSerializer(serializers.ModelSerializer):
    provider_id = serializers.IntegerField(source="provider.id", read_only=True)
    provider_name = serializers.CharField(source="provider.professional_name", read_only=True)
    usdt_wallet_confirm = serializers.CharField(write_only=True, required=False, allow_blank=True)

    saudi_iban_masked = serializers.SerializerMethodField()
    iban_masked = serializers.SerializerMethodField()
    bank_account_number_masked = serializers.SerializerMethodField()
    routing_number_masked = serializers.SerializerMethodField()
    ifsc_code_masked = serializers.SerializerMethodField()
    mpesa_phone_masked = serializers.SerializerMethodField()
    usdt_wallet_masked = serializers.SerializerMethodField()

    class Meta:
        model = ProviderPayoutProfile
        fields = (
            "id",
            "provider_id",
            "provider_name",
            "payout_country",
            "method",
            "bank_account_name",
            "bank_name",
            "saudi_iban",
            "saudi_iban_masked",
            "bank_account_number",
            "bank_account_number_masked",
            "iban",
            "iban_masked",
            "swift_bic",
            "routing_number",
            "routing_number_masked",
            "sort_code",
            "branch_code",
            "ifsc_code",
            "ifsc_code_masked",
            "bank_account_type",
            "mpesa_full_name",
            "mpesa_phone",
            "mpesa_phone_masked",
            "usdt_network",
            "usdt_wallet_address",
            "usdt_wallet_confirm",
            "usdt_wallet_masked",
            "stripe_connect_account_id",
            "stripe_connect_status",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "provider_id",
            "provider_name",
            "saudi_iban_masked",
            "iban_masked",
            "bank_account_number_masked",
            "routing_number_masked",
            "ifsc_code_masked",
            "mpesa_phone_masked",
            "usdt_wallet_masked",
            "stripe_connect_account_id",
            "stripe_connect_status",
            "created_at",
            "updated_at",
        )

    def get_saudi_iban_masked(self, obj):
        return mask_sensitive_value(obj.saudi_iban, keep_start=4, keep_end=4)

    def get_iban_masked(self, obj):
        return mask_sensitive_value(obj.iban, keep_start=4, keep_end=4)

    def get_bank_account_number_masked(self, obj):
        return mask_sensitive_value(obj.bank_account_number, keep_start=2, keep_end=4)

    def get_routing_number_masked(self, obj):
        return mask_sensitive_value(obj.routing_number, keep_start=2, keep_end=3)

    def get_ifsc_code_masked(self, obj):
        return mask_sensitive_value(obj.ifsc_code, keep_start=4, keep_end=3)

    def get_mpesa_phone_masked(self, obj):
        return mask_sensitive_value(obj.mpesa_phone, keep_start=4, keep_end=3)

    def get_usdt_wallet_masked(self, obj):
        return mask_sensitive_value(obj.usdt_wallet_address, keep_start=6, keep_end=4)

    def validate(self, attrs):
        usdt_confirm = attrs.pop("usdt_wallet_confirm", None)
        method = attrs.get("method", getattr(self.instance, "method", "")).strip()
        raw_country = attrs.get("payout_country", getattr(self.instance, "payout_country", "")).strip()

        # Preserve compatibility ONLY for legacy SAUDI_BANK / MPESA callers that omit country.
        # Never infer SA for USDT or generic BANK_TRANSFER.
        if not raw_country:
            if method == ProviderPayoutProfile.Method.SAUDI_BANK:
                raw_country = "SA"
            elif method == ProviderPayoutProfile.Method.MPESA:
                raw_country = "KE"

        code = normalize_country_code(raw_country)
        if not code:
            raise serializers.ValidationError({"payout_country": "Select your payout country."})

        allowed, reason = is_country_method_allowed(code, method)
        if not allowed:
            raise serializers.ValidationError({"method": reason})
        attrs["payout_country"] = code

        # Normalize legacy SAUDI_BANK / INTL_BANK -> BANK_TRANSFER internally while validating by country schema
        is_bank = method in {
            ProviderPayoutProfile.Method.BANK_TRANSFER,
            ProviderPayoutProfile.Method.SAUDI_BANK,
            ProviderPayoutProfile.Method.INTL_BANK,
        }
        if is_bank:
            db_cfg = PayoutCountryConfig.objects.filter(country_code=code).first()
            req_fields = get_bank_schema_for_country(code, db_cfg)["required_fields"]
            account_name = str(attrs.get("bank_account_name", getattr(self.instance, "bank_account_name", ""))).strip()
            bank_name = str(attrs.get("bank_name", getattr(self.instance, "bank_name", ""))).strip()
            if not account_name:
                raise serializers.ValidationError({"bank_account_name": "Account holder name is required."})
            if not bank_name:
                raise serializers.ValidationError({"bank_name": "Bank name is required."})

            if "saudi_iban" in req_fields:
                iban_val = str(
                    attrs.get("saudi_iban") or attrs.get("iban") or getattr(self.instance, "saudi_iban", "")
                ).replace(" ", "").upper()
                if not iban_val.startswith("SA"):
                    raise serializers.ValidationError({"saudi_iban": "Saudi IBAN must start with SA."})
                if not validate_saudi_iban_checksum(iban_val):
                    raise serializers.ValidationError({"saudi_iban": "Saudi IBAN format or checksum is invalid."})
                attrs["saudi_iban"] = iban_val
                attrs["iban"] = iban_val

            if "sort_code" in req_fields:
                sort_code = str(attrs.get("sort_code", getattr(self.instance, "sort_code", ""))).replace("-", "").replace(" ", "")
                if not UK_SORT_CODE_RE.match(sort_code):
                    raise serializers.ValidationError({"sort_code": "Enter a valid 6-digit UK sort code."})
                attrs["sort_code"] = sort_code

            if "routing_number" in req_fields:
                routing = str(attrs.get("routing_number", getattr(self.instance, "routing_number", ""))).replace(" ", "")
                if not US_ROUTING_RE.match(routing):
                    raise serializers.ValidationError({"routing_number": "Enter a valid 9-digit US routing number."})
                attrs["routing_number"] = routing

            if "ifsc_code" in req_fields:
                ifsc = str(attrs.get("ifsc_code", getattr(self.instance, "ifsc_code", ""))).replace(" ", "").upper()
                if not IN_IFSC_RE.match(ifsc):
                    raise serializers.ValidationError({"ifsc_code": "Enter a valid 11-character Indian IFSC code."})
                attrs["ifsc_code"] = ifsc

            if "bank_account_number" in req_fields:
                acc = str(attrs.get("bank_account_number", getattr(self.instance, "bank_account_number", ""))).replace(" ", "")
                if not acc or len(acc) < 4:
                    raise serializers.ValidationError({"bank_account_number": "Bank account number is required."})
                attrs["bank_account_number"] = acc

            if "iban" in req_fields:
                iban_val = str(attrs.get("iban", getattr(self.instance, "iban", ""))).replace(" ", "").upper()
                if not GENERIC_IBAN_RE.match(iban_val):
                    raise serializers.ValidationError({"iban": "Enter a valid IBAN."})
                attrs["iban"] = iban_val

            if "swift_bic" in req_fields:
                swift = str(attrs.get("swift_bic", getattr(self.instance, "swift_bic", ""))).replace(" ", "").upper()
                if not SWIFT_BIC_RE.match(swift):
                    raise serializers.ValidationError({"swift_bic": "Enter a valid 8 or 11 character SWIFT/BIC code."})
                attrs["swift_bic"] = swift

        elif method == ProviderPayoutProfile.Method.MPESA:
            full_name = str(attrs.get("mpesa_full_name", getattr(self.instance, "mpesa_full_name", ""))).strip()
            phone = str(attrs.get("mpesa_phone", getattr(self.instance, "mpesa_phone", ""))).replace(" ", "")
            if not full_name:
                raise serializers.ValidationError({"mpesa_full_name": "M-Pesa full name is required."})
            if code == "KE" and not KENYA_MPESA_RE.match(phone):
                raise serializers.ValidationError({"mpesa_phone": "Enter a valid Kenyan M-Pesa mobile number (+2547XXXXXXXX or +2541XXXXXXXX)."})
            elif not phone.startswith("+") or len(phone) < 10:
                raise serializers.ValidationError({"mpesa_phone": "Enter a valid international M-Pesa mobile number."})
            attrs["mpesa_phone"] = phone

        elif method == ProviderPayoutProfile.Method.USDT:
            network = attrs.get("usdt_network", getattr(self.instance, "usdt_network", ""))
            wallet_address = str(
                attrs.get("usdt_wallet_address", getattr(self.instance, "usdt_wallet_address", ""))
            ).strip()
            if network not in {ProviderPayoutProfile.UsdtNetwork.TRC20, ProviderPayoutProfile.UsdtNetwork.ERC20}:
                raise serializers.ValidationError({"usdt_network": "USDT network must be TRC20 or ERC20."})
            if usdt_confirm is not None and usdt_confirm.strip() != wallet_address:
                raise serializers.ValidationError({"usdt_wallet_confirm": "USDT wallet addresses do not match."})
            if network == ProviderPayoutProfile.UsdtNetwork.TRC20 and not USDT_TRC20_RE.match(wallet_address):
                raise serializers.ValidationError({"usdt_wallet_address": "Enter a valid TRC20 address starting with T (34 characters)."})
            if network == ProviderPayoutProfile.UsdtNetwork.ERC20 and not USDT_ERC20_RE.match(wallet_address):
                raise serializers.ValidationError({"usdt_wallet_address": "Enter a valid ERC20 address starting with 0x (42 characters)."})
            attrs["usdt_wallet_address"] = wallet_address
        else:
            raise serializers.ValidationError({"method": "Unsupported payout method."})

        return attrs


class PayoutLedgerSerializer(serializers.ModelSerializer):
    provider_name = serializers.CharField(source="provider.professional_name", read_only=True)
    booking_reference = serializers.CharField(source="booking.public_reference", read_only=True)
    approved_by_name = serializers.CharField(source="approved_by.get_full_name", read_only=True)
    paid_by_name = serializers.CharField(source="paid_by.get_full_name", read_only=True)
    payout_window_start_at = serializers.SerializerMethodField()
    payout_window_end_at = serializers.SerializerMethodField()
    payout_window_state = serializers.SerializerMethodField()

    def get_payout_window_start_at(self, obj):
        if not obj.approved_at:
            return None
        return obj.approved_at + timezone.timedelta(hours=24)

    def get_payout_window_end_at(self, obj):
        if not obj.approved_at:
            return None
        return obj.approved_at + timezone.timedelta(hours=48)

    def get_payout_window_state(self, obj):
        if not obj.approved_at:
            return "NOT_STARTED"
        now = timezone.now()
        if now < obj.approved_at + timezone.timedelta(hours=24):
            return "BEFORE_WINDOW"
        if now <= obj.approved_at + timezone.timedelta(hours=48):
            return "IN_WINDOW"
        return "WINDOW_ELAPSED"

    class Meta:
        model = PayoutLedger
        fields = (
            "id",
            "provider",
            "provider_name",
            "booking",
            "booking_reference",
            "gross_amount",
            "platform_fee",
            "net_amount",
            "status",
            "payout_method",
            "payout_details_snapshot",
            "payout_date",
            "admin_note",
            "approved_by",
            "approved_by_name",
            "approved_at",
            "paid_by",
            "paid_by_name",
            "paid_at",
            "payout_window_start_at",
            "payout_window_end_at",
            "payout_window_state",
            "created_at",
            "updated_at",
        )


class PayoutActionSerializer(serializers.Serializer):
    admin_note = serializers.CharField(required=False, allow_blank=True, max_length=500)
