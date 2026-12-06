"""Canonical international data normalisation and validation helpers."""
from __future__ import annotations

import re
from zoneinfo import ZoneInfo

E164_REGEX = re.compile(r"^\+[1-9]\d{6,14}$")
EMAIL_LIKE_REGEX = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
URL_LIKE_REGEX = re.compile(r"(https?://|www\.)", re.IGNORECASE)
PHONE_ABUSE_REGEX = re.compile(r"(\+?\d[\d\s\-()]{6,}\d)")

# Representative mapping for common legacy country names -> ISO 3166-1 alpha-2
COUNTRY_NAME_TO_ALPHA2: dict[str, str] = {
    "afghanistan": "AF",
    "albania": "AL",
    "algeria": "DZ",
    "argentina": "AR",
    "australia": "AU",
    "austria": "AT",
    "bahrain": "BH",
    "bangladesh": "BD",
    "belgium": "BE",
    "bosnia and herzegovina": "BA",
    "brazil": "BR",
    "brunei": "BN",
    "canada": "CA",
    "china": "CN",
    "cote d'ivoire": "CI",
    "ivory coast": "CI",
    "denmark": "DK",
    "djibouti": "DJ",
    "egypt": "EG",
    "eritrea": "ER",
    "ethiopia": "ET",
    "finland": "FI",
    "france": "FR",
    "germany": "DE",
    "ghana": "GH",
    "greece": "GR",
    "india": "IN",
    "indonesia": "ID",
    "iran": "IR",
    "iraq": "IQ",
    "ireland": "IE",
    "italy": "IT",
    "japan": "JP",
    "jordan": "JO",
    "kazakhstan": "KZ",
    "kenya": "KE",
    "kuwait": "KW",
    "lebanon": "LB",
    "libya": "LY",
    "malaysia": "MY",
    "maldives": "MV",
    "mali": "ML",
    "mauritania": "MR",
    "mauritius": "MU",
    "morocco": "MA",
    "netherlands": "NL",
    "new zealand": "NZ",
    "niger": "NE",
    "nigeria": "NG",
    "norway": "NO",
    "oman": "OM",
    "pakistan": "PK",
    "palestine": "PS",
    "philippines": "PH",
    "poland": "PL",
    "portugal": "PT",
    "qatar": "QA",
    "russia": "RU",
    "rwanda": "RW",
    "saudi arabia": "SA",
    "ksa": "SA",
    "senegal": "SN",
    "singapore": "SG",
    "somalia": "SO",
    "south africa": "ZA",
    "south korea": "KR",
    "spain": "ES",
    "sri lanka": "LK",
    "sudan": "SD",
    "sweden": "SE",
    "switzerland": "CH",
    "syria": "SY",
    "tanzania": "TZ",
    "thailand": "TH",
    "tunisia": "TN",
    "turkey": "TR",
    "turkiye": "TR",
    "uganda": "UG",
    "ukraine": "UA",
    "united arab emirates": "AE",
    "uae": "AE",
    "united kingdom": "GB",
    "uk": "GB",
    "great britain": "GB",
    "united states": "US",
    "usa": "US",
    "united states of america": "US",
    "uzbekistan": "UZ",
    "vietnam": "VN",
    "yemen": "YE",
    "zambia": "ZM",
    "zimbabwe": "ZW",
}

ALPHA2_TO_CANONICAL_NAME: dict[str, str] = {
    "SA": "Saudi Arabia",
    "KE": "Kenya",
    "TZ": "Tanzania",
    "UG": "Uganda",
    "SO": "Somalia",
    "ET": "Ethiopia",
    "GB": "United Kingdom",
    "US": "United States",
    "AE": "United Arab Emirates",
    "ID": "Indonesia",
    "MY": "Malaysia",
    "EG": "Egypt",
    "PK": "Pakistan",
    "IN": "India",
    "NG": "Nigeria",
    "TR": "Turkey",
    "MA": "Morocco",
    "DZ": "Algeria",
    "TN": "Tunisia",
    "JO": "Jordan",
    "KW": "Kuwait",
    "QA": "Qatar",
    "BH": "Bahrain",
    "OM": "Oman",
    "FR": "France",
    "DE": "Germany",
    "CA": "Canada",
    "AU": "Australia",
    "BD": "Bangladesh",
    "ZA": "South Africa",
}


def normalize_country_code(raw: str) -> str:
    val = (raw or "").strip()
    if not val:
        return ""
    if len(val) == 2 and val.isalpha():
        return val.upper()
    return COUNTRY_NAME_TO_ALPHA2.get(val.lower(), "")


def country_filter_variants(raw: str) -> list[str]:
    """Return both ISO alpha-2 and canonical name variants for backward-compatible DB filtering."""
    val = (raw or "").strip()
    if not val:
        return []
    code = normalize_country_code(val)
    variants = {val}
    if code:
        variants.add(code)
        if code in ALPHA2_TO_CANONICAL_NAME:
            variants.add(ALPHA2_TO_CANONICAL_NAME[code])
        for name_key, alpha2 in COUNTRY_NAME_TO_ALPHA2.items():
            if alpha2 == code:
                variants.add(name_key.title())
    return list(variants)


def is_valid_iana_timezone(tz: str) -> bool:
    try:
        ZoneInfo((tz or "UTC").strip())
        return True
    except Exception:
        return False


def normalize_e164_phone(raw: str) -> str:
    cleaned = re.sub(r"[\s\-().]+", "", (raw or "").strip())
    if not cleaned:
        return ""
    if not E164_REGEX.match(cleaned):
        raise ValueError("Enter a valid international phone number in E.164 format (e.g. +254712345678).")
    return cleaned


def normalize_string_list(items: list[str], *, max_items: int = 25, max_len: int = 60, block_contact_abuse: bool = False) -> list[str]:
    seen_lower: set[str] = set()
    result: list[str] = []
    for raw in items or []:
        cleaned = re.sub(r"\s+", " ", str(raw or "")).strip()
        if not cleaned:
            continue
        if len(cleaned) < 2 or len(cleaned) > max_len:
            raise ValueError(f"Each item must be between 2 and {max_len} characters.")
        if "<" in cleaned or ">" in cleaned:
            raise ValueError("Invalid characters in item.")
        if block_contact_abuse and (
            EMAIL_LIKE_REGEX.search(cleaned)
            or URL_LIKE_REGEX.search(cleaned)
            or PHONE_ABUSE_REGEX.search(cleaned)
        ):
            raise ValueError("Specialisations cannot contain contact information or URLs.")
        key = cleaned.lower()
        if key not in seen_lower:
            seen_lower.add(key)
            result.append(cleaned)
        if len(result) >= max_items:
            break
    return result
