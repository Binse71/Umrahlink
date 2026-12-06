"""Backend-controlled + admin-managed country-aware payout eligibility matrix."""
from __future__ import annotations

import re
from django.conf import settings
from core.intl_data import normalize_country_code

SAUDI_IBAN_RE = re.compile(r"^SA\d{2}[A-Z0-9]{20}$")
GENERIC_IBAN_RE = re.compile(r"^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$")
SWIFT_BIC_RE = re.compile(r"^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$")
UK_SORT_CODE_RE = re.compile(r"^\d{6}$")
US_ROUTING_RE = re.compile(r"^\d{9}$")
IN_IFSC_RE = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
KENYA_MPESA_RE = re.compile(r"^\+254[17]\d{8}$")
USDT_TRC20_RE = re.compile(r"^T[1-9A-HJ-NP-Za-km-z]{33}$")
USDT_ERC20_RE = re.compile(r"^0x[a-fA-F0-9]{40}$")


def validate_saudi_iban_checksum(iban: str) -> bool:
    cleaned = (iban or "").replace(" ", "").upper()
    if not SAUDI_IBAN_RE.match(cleaned):
        return False
    rearranged = cleaned[4:] + cleaned[:4]
    numeric = "".join(str(ord(ch) - 55) if ch.isalpha() else ch for ch in rearranged)
    return int(numeric) % 97 == 1


# Centralised country-specific banking schemas (extensible without UI redesign)
COUNTRY_BANK_SCHEMAS: dict[str, dict] = {
    "SA": {
        "currency": "SAR / USD",
        "required_fields": ["bank_account_name", "bank_name", "saudi_iban"],
        "note_en": "Manual admin transfer to a verified Saudi IBAN",
        "note_ar": "تحويل يدوي من الإدارة إلى حساب آيبان سعودي موثق",
    },
    "GB": {
        "currency": "GBP / USD",
        "required_fields": ["bank_account_name", "bank_name", "sort_code", "bank_account_number"],
        "note_en": "Manual admin transfer using UK sort code and account number",
        "note_ar": "تحويل يدوي باستخدام رمز الفرز البريطاني ورقم الحساب",
    },
    "US": {
        "currency": "USD",
        "required_fields": ["bank_account_name", "bank_name", "routing_number", "bank_account_number", "bank_account_type"],
        "note_en": "Manual admin transfer using US routing number and account number",
        "note_ar": "تحويل يدوي باستخدام رقم التوجيه الأمريكي ورقم الحساب",
    },
    "KE": {
        "currency": "KES / USD",
        "required_fields": ["bank_account_name", "bank_name", "bank_account_number", "branch_code"],
        "note_en": "Manual admin transfer using Kenyan bank account number and branch",
        "note_ar": "تحويل يدوي باستخدام رقم الحساب البنكي الكيني والفرع",
    },
    "IN": {
        "currency": "INR / USD",
        "required_fields": ["bank_account_name", "bank_name", "bank_account_number", "ifsc_code"],
        "note_en": "Manual admin transfer using Indian account number and IFSC code",
        "note_ar": "تحويل يدوي باستخدام رقم الحساب الهندي ورمز IFSC",
    },
    "PK": {
        "currency": "PKR / USD",
        "required_fields": ["bank_account_name", "bank_name", "iban", "swift_bic"],
        "note_en": "Manual admin transfer using Pakistani IBAN and SWIFT/BIC",
        "note_ar": "تحويل يدوي باستخدام الآيبان الباكستاني ورمز SWIFT/BIC",
    },
}

DEFAULT_BANK_SCHEMA = {
    "currency": "Local / USD",
    "required_fields": ["bank_account_name", "bank_name", "iban", "swift_bic"],
    "note_en": "Manual admin transfer using IBAN and SWIFT/BIC",
    "note_ar": "تحويل يدوي باستخدام الآيبان ورمز SWIFT/BIC",
}

DEFAULT_COUNTRY_AVAILABILITY: dict[str, dict] = {
    "SA": {"bank": "AVAILABLE", "mpesa": "UNAVAILABLE", "usdt": "AVAILABLE"},
    "GB": {"bank": "AVAILABLE", "mpesa": "UNAVAILABLE", "usdt": "AVAILABLE"},
    "US": {"bank": "AVAILABLE", "mpesa": "UNAVAILABLE", "usdt": "AVAILABLE"},
    "AE": {"bank": "AVAILABLE", "mpesa": "UNAVAILABLE", "usdt": "AVAILABLE"},
    "KE": {
        "bank": "AVAILABLE",
        "mpesa": "AVAILABLE",
        "mpesa_operator": "Safaricom M-Pesa",
        "mpesa_calling_code": "+254",
        "usdt": "AVAILABLE",
    },
    "TZ": {
        "bank": "UNAVAILABLE",
        "mpesa": "UNAVAILABLE",
        "mpesa_operator": "Vodacom M-Pesa",
        "mpesa_calling_code": "+255",
        "usdt": "UNAVAILABLE",
    },
}


def get_bank_schema_for_country(code: str, db_cfg=None) -> dict:
    base = COUNTRY_BANK_SCHEMAS.get(code, DEFAULT_BANK_SCHEMA)
    if db_cfg and db_cfg.bank_required_fields:
        return {**base, "required_fields": list(db_cfg.bank_required_fields)}
    return base


def get_country_payout_options(country_raw: str) -> dict:
    from payouts.models import PayoutCountryConfig

    code = normalize_country_code(country_raw)
    if not code:
        return {"country": "", "has_available_methods": False, "methods": []}

    db_cfg = PayoutCountryConfig.objects.filter(country_code=code).first()
    defaults = DEFAULT_COUNTRY_AVAILABILITY.get(code, {})

    bank_status = db_cfg.bank_transfer_status if db_cfg else defaults.get("bank", "UNAVAILABLE")
    mpesa_status = db_cfg.mpesa_status if db_cfg else defaults.get("mpesa", "UNAVAILABLE")
    mpesa_operator = (db_cfg.mpesa_operator if db_cfg and db_cfg.mpesa_operator else defaults.get("mpesa_operator", ""))
    mpesa_code = (db_cfg.mpesa_calling_code if db_cfg and db_cfg.mpesa_calling_code else defaults.get("mpesa_calling_code", ""))
    usdt_status = db_cfg.usdt_status if db_cfg else defaults.get("usdt", "UNAVAILABLE")

    connect_platform_ready = bool(getattr(settings, "STRIPE_CONNECT_ENABLED", False))
    connect_country_eligible = code in {"GB", "US", "CA", "AU", "DE", "FR", "NL", "ES", "IT", "IE", "SE", "NO", "DK", "FI", "SG", "AE"}
    connect_available = connect_platform_ready and connect_country_eligible

    bank_schema = get_bank_schema_for_country(code, db_cfg)

    methods: list[dict] = [
        {
            "method": "STRIPE_CONNECT",
            "processing": "STRIPE_MANAGED",
            "label_en": "Stripe Connect",
            "label_ar": "Stripe Connect",
            "action_en": "Connect with Stripe",
            "action_ar": "الربط عبر Stripe",
            "operator": "Stripe",
            "currency": "USD / Local",
            "available": connect_available,
            "status": "AVAILABLE" if connect_available else "PENDING_CONFIG",
            "required_fields": [],
            "note_en": (
                "Stripe-hosted onboarding and automated bank payouts"
                if connect_available
                else "Stripe-hosted onboarding requires platform Connect activation or is not eligible in this country"
            ),
            "note_ar": (
                "تهيئة الحساب والتحويلات البنكية عبر Stripe"
                if connect_available
                else "يتطلب تفعيل Stripe Connect على حساب المنصة أو غير مدعوم في هذه الدولة"
            ),
        },
        {
            "method": "BANK_TRANSFER",
            "processing": "MANUAL_ADMIN",
            "label_en": "Bank transfer",
            "label_ar": "تحويل بنكي",
            "action_en": "Add bank account",
            "action_ar": "إضافة حساب بنكي",
            "operator": "Manual Admin Transfer",
            "currency": bank_schema["currency"],
            "available": bank_status == "AVAILABLE",
            "status": bank_status,
            "required_fields": bank_schema["required_fields"],
            "note_en": bank_schema["note_en"] if bank_status == "AVAILABLE" else "Bank transfer is not currently enabled for this country",
            "note_ar": bank_schema["note_ar"] if bank_status == "AVAILABLE" else "التحويل البنكي غير متاح حالياً لهذه الدولة",
        },
    ]

    if mpesa_operator or mpesa_status != "UNAVAILABLE":
        methods.append(
            {
                "method": "MPESA",
                "processing": "MANUAL_ADMIN",
                "label_en": f"M-Pesa ({mpesa_operator or code})",
                "label_ar": f"M-Pesa ({mpesa_operator or code})",
                "action_en": "Add M-Pesa account",
                "action_ar": "إضافة حساب M-Pesa",
                "operator": mpesa_operator or "M-Pesa",
                "currency": "Local / USD",
                "available": mpesa_status == "AVAILABLE",
                "status": mpesa_status,
                "calling_code": mpesa_code,
                "required_fields": ["mpesa_full_name", "mpesa_phone"] if mpesa_status == "AVAILABLE" else [],
                "note_en": (
                    f"Manual admin payout via {mpesa_operator or 'M-Pesa'} ({mpesa_code})"
                    if mpesa_status == "AVAILABLE"
                    else f"{mpesa_operator or 'M-Pesa'} ({mpesa_code}) is not yet operationally enabled"
                ),
                "note_ar": (
                    f"تحويل يدوي عبر {mpesa_operator or 'M-Pesa'} ({mpesa_code})"
                    if mpesa_status == "AVAILABLE"
                    else f"{mpesa_operator or 'M-Pesa'} ({mpesa_code}) غير مفعّل تشغيلياً بعد"
                ),
            }
        )

    methods.append(
        {
            "method": "USDT",
            "processing": "MANUAL_ADMIN",
            "label_en": "USDT",
            "label_ar": "USDT",
            "action_en": "Add USDT wallet",
            "action_ar": "إضافة محفظة USDT",
            "operator": "TRC20 / ERC20",
            "currency": "USDT",
            "available": usdt_status == "AVAILABLE",
            "status": usdt_status,
            "required_fields": ["usdt_network", "usdt_wallet_address"] if usdt_status == "AVAILABLE" else [],
            "note_en": (
                "Manual admin settlement via TRC20 or ERC20. Transfers are irreversible"
                if usdt_status == "AVAILABLE"
                else "USDT payouts are not available for this country"
            ),
            "note_ar": (
                "تحويل يدوي عبر TRC20 أو ERC20. التحويلات غير قابلة للاسترداد"
                if usdt_status == "AVAILABLE"
                else "السحب عبر USDT غير متاح لهذه الدولة"
            ),
        }
    )

    available_methods = [m for m in methods if m.get("available")]
    return {
        "country": code,
        "has_available_methods": len(available_methods) > 0,
        "methods": methods,
    }


def is_country_method_allowed(country_raw: str, method: str) -> tuple[bool, str]:
    code = normalize_country_code(country_raw)
    if not code:
        return False, "Select a valid payout country."
    normalized_method = "BANK_TRANSFER" if method in {"SAUDI_BANK", "INTL_BANK"} else method
    options = get_country_payout_options(code)
    match = next((m for m in options["methods"] if m["method"] == normalized_method), None)
    if not match or not match.get("available"):
        return False, f"Payout method {method} is not currently available for country {code}."
    return True, ""


def mask_sensitive_value(val: str, *, keep_start: int = 4, keep_end: int = 4) -> str:
    cleaned = (val or "").strip()
    if not cleaned:
        return ""
    if len(cleaned) <= keep_start + keep_end:
        return "*" * len(cleaned)
    return f"{cleaned[:keep_start]}{'*' * max(4, len(cleaned) - keep_start - keep_end)}{cleaned[-keep_end:]}"
