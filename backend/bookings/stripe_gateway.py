import hashlib
import hmac
import json
import time
from decimal import Decimal
from typing import Any, Optional
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings

STRIPE_API_BASE_URL = "https://api.stripe.com"


class StripeError(RuntimeError):
    pass


class StripeConfigurationError(StripeError):
    pass


class StripeAPIError(StripeError):
    pass


class StripeSignatureError(StripeError):
    pass


def is_configured() -> bool:
    return bool(settings.STRIPE_SECRET_KEY)


def resolve_api_base_url() -> str:
    if settings.STRIPE_API_BASE_URL:
        return settings.STRIPE_API_BASE_URL.rstrip("/")
    return STRIPE_API_BASE_URL


def _require_configuration() -> None:
    if not settings.STRIPE_SECRET_KEY:
        raise StripeConfigurationError("Stripe secret key is missing. Set STRIPE_SECRET_KEY.")


def _parse_json_response(raw: bytes) -> dict[str, Any]:
    if not raw:
        return {}
    try:
        payload = json.loads(raw.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise StripeAPIError("Stripe returned invalid JSON.") from exc
    if isinstance(payload, dict):
        return payload
    raise StripeAPIError("Stripe returned an unexpected response format.")


def _request_form(
    *,
    method: str,
    path: str,
    payload: Optional[dict[str, Any]] = None,
    query: Optional[dict[str, Any]] = None,
    idempotency_key: Optional[str] = None,
) -> dict[str, Any]:
    _require_configuration()
    base_url = resolve_api_base_url()
    url = f"{base_url}{path}"
    if query:
        url = f"{url}?{urlencode(query, doseq=True)}"

    data = None
    if payload is not None:
        normalized_payload = {key: str(value) for key, value in payload.items() if value is not None}
        data = urlencode(normalized_payload, doseq=True).encode("utf-8")

    headers = {
        "Authorization": f"Bearer {settings.STRIPE_SECRET_KEY}",
        "Accept": "application/json",
    }
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    if data is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded"

    request = Request(url, data=data, headers=headers, method=method.upper())

    try:
        with urlopen(request, timeout=25) as response:
            body = response.read()
            parsed = _parse_json_response(body)
            http_status = response.status
    except HTTPError as exc:
        body = exc.read() if hasattr(exc, "read") else b""
        parsed = _parse_json_response(body) if body else {}
        message = parsed.get("error", {}).get("message") or parsed.get("message") or f"Stripe HTTP {exc.code}"
        raise StripeAPIError(str(message))
    except URLError as exc:
        raise StripeAPIError(f"Unable to reach Stripe: {exc.reason}") from exc

    if http_status >= 400:
        message = parsed.get("error", {}).get("message") or parsed.get("message") or f"Stripe HTTP {http_status}"
        raise StripeAPIError(str(message))

    if parsed.get("error"):
        message = parsed.get("error", {}).get("message") or parsed.get("message") or "Stripe request failed."
        raise StripeAPIError(str(message))

    return parsed


def amount_to_minor_units(amount: Decimal) -> int:
    quantized = amount.quantize(Decimal("0.01"))
    return int((quantized * Decimal("100")).to_integral_value())


def create_checkout_session(
    *,
    booking_id: int,
    booking_reference: str,
    amount: Decimal,
    currency: str,
    description: str,
    success_url: str,
    cancel_url: str,
    customer_email: str,
    payment_method: str,
    extra_metadata: Optional[dict[str, str]] = None,
) -> dict[str, Any]:
    unit_amount = amount_to_minor_units(amount)
    if unit_amount <= 0:
        raise StripeAPIError("Stripe amount must be greater than zero.")

    payload: dict[str, Any] = {
        "mode": "payment",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": booking_reference,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": str(currency or "USD").lower(),
        "line_items[0][price_data][unit_amount]": str(unit_amount),
        "line_items[0][price_data][product_data][name]": description[:120],
        "metadata[booking_id]": str(booking_id),
        "metadata[booking_reference]": booking_reference,
        "metadata[payment_method_requested]": payment_method,
        "payment_intent_data[metadata][booking_id]": str(booking_id),
        "payment_intent_data[metadata][booking_reference]": booking_reference,
    }
    if customer_email:
        payload["customer_email"] = customer_email
    if extra_metadata:
        for k, v in extra_metadata.items():
            payload[f"metadata[{k}]"] = str(v)
            payload[f"payment_intent_data[metadata][{k}]"] = str(v)

    # Stripe routes Apple Pay through card networks in Checkout.
    payload["payment_method_types[0]"] = "card"

    return _request_form(method="POST", path="/v1/checkout/sessions", payload=payload)


def retrieve_checkout_session(*, session_id: str) -> dict[str, Any]:
    if not session_id:
        raise StripeAPIError("Stripe session id is required.")
    return _request_form(method="GET", path=f"/v1/checkout/sessions/{session_id}")


def create_refund(*, payment_intent: str = "", charge: str = "", reason: str = "requested_by_customer") -> dict[str, Any]:
    payload: dict[str, Any] = {}
    payment_intent = str(payment_intent or "").strip()
    charge = str(charge or "").strip()

    if payment_intent:
        payload["payment_intent"] = payment_intent
    elif charge:
        payload["charge"] = charge
    else:
        raise StripeAPIError("Provide payment_intent or charge to create Stripe refund.")

    if reason:
        payload["reason"] = reason

    return _request_form(method="POST", path="/v1/refunds", payload=payload)


def construct_event(*, payload: bytes, signature_header: str, secret: Optional[str] = None) -> dict[str, Any]:
    if not payload:
        raise StripeSignatureError("Stripe webhook payload is empty.")

    webhook_secret = (secret or settings.STRIPE_WEBHOOK_SECRET or "").strip()
    if not webhook_secret:
        raise StripeConfigurationError("Stripe webhook secret is missing. Set STRIPE_WEBHOOK_SECRET.")

    if not signature_header:
        raise StripeSignatureError("Missing Stripe-Signature header.")

    timestamp = ""
    signatures: list[str] = []
    for fragment in signature_header.split(","):
        part = fragment.strip()
        if "=" not in part:
            continue
        key, value = part.split("=", 1)
        key = key.strip()
        value = value.strip()
        if key == "t":
            timestamp = value
        elif key == "v1":
            signatures.append(value)

    if not timestamp or not signatures:
        raise StripeSignatureError("Invalid Stripe-Signature header.")

    try:
        timestamp_int = int(timestamp)
    except ValueError as exc:
        raise StripeSignatureError("Invalid Stripe signature timestamp.") from exc

    tolerance = int(getattr(settings, "STRIPE_WEBHOOK_TOLERANCE", 300))
    if tolerance > 0 and abs(int(time.time()) - timestamp_int) > tolerance:
        raise StripeSignatureError("Stripe webhook signature timestamp is outside tolerance.")

    signed_payload = f"{timestamp}.{payload.decode('utf-8')}".encode("utf-8")
    expected_signature = hmac.new(
        webhook_secret.encode("utf-8"),
        signed_payload,
        hashlib.sha256,
    ).hexdigest()

    if not any(hmac.compare_digest(expected_signature, signature) for signature in signatures):
        raise StripeSignatureError("Invalid Stripe webhook signature.")

    try:
        data = json.loads(payload.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise StripeSignatureError("Stripe webhook payload is not valid JSON.") from exc
    if not isinstance(data, dict):
        raise StripeSignatureError("Stripe webhook payload must be a JSON object.")
    return data


def create_connect_account(*, email: str, country: str, user_id: int) -> dict[str, Any]:
    payload = {
        "type": "express",
        "country": country.upper(),
        "email": email,
        "capabilities[transfers][requested]": "true",
        "metadata[umrah_link_user_id]": str(user_id),
    }
    return _request_form(
        method="POST",
        path="/v1/accounts",
        payload=payload,
        idempotency_key=f"connect-acct-u{user_id}-{country.upper()}",
    )


def retrieve_connect_account(*, account_id: str) -> dict[str, Any]:
    return _request_form(method="GET", path=f"/v1/accounts/{account_id}")


def create_connect_account_link(
    *,
    account_id: str,
    refresh_url: str,
    return_url: str,
    link_type: str = "account_onboarding",
) -> dict[str, Any]:
    return _request_form(
        method="POST",
        path="/v1/account_links",
        payload={
            "account": account_id,
            "refresh_url": refresh_url,
            "return_url": return_url,
            "type": link_type,
        },
    )


def create_connect_login_link(*, account_id: str) -> dict[str, Any]:
    return _request_form(method="POST", path=f"/v1/accounts/{account_id}/login_links", payload={})


def create_connect_transfer(
    *,
    amount_usd: Decimal,
    destination_account_id: str,
    withdrawal_id: int,
    idempotency_key: str,
) -> dict[str, Any]:
    cents = int((Decimal(amount_usd) * Decimal("100")).quantize(Decimal("1")))
    return _request_form(
        method="POST",
        path="/v1/transfers",
        payload={
            "amount": str(cents),
            "currency": "usd",
            "destination": destination_account_id,
            "transfer_group": f"withdrawal:{withdrawal_id}",
            "metadata[withdrawal_id]": str(withdrawal_id),
        },
        idempotency_key=idempotency_key,
    )


def derive_connect_status(account_payload: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    details_submitted = bool(account_payload.get("details_submitted"))
    payouts_enabled = bool(account_payload.get("payouts_enabled"))
    capabilities = account_payload.get("capabilities") or {}
    transfers_cap = str(capabilities.get("transfers") or "")
    requirements = account_payload.get("requirements") or {}
    disabled_reason = str(requirements.get("disabled_reason") or "")
    currently_due = list(requirements.get("currently_due") or [])
    pending_verification = list(requirements.get("pending_verification") or [])

    if disabled_reason:
        mapped = "PAYOUTS_RESTRICTED"
    elif details_submitted and payouts_enabled and transfers_cap == "active":
        mapped = "CONNECTED"
    elif currently_due:
        mapped = "INFO_REQUIRED" if details_submitted else "ONBOARDING_INCOMPLETE"
    elif details_submitted and (pending_verification or not payouts_enabled):
        mapped = "VERIFICATION_PENDING"
    elif details_submitted:
        mapped = "CONNECTED"
    else:
        mapped = "ONBOARDING_INCOMPLETE"

    return mapped, {
        "details_submitted": details_submitted,
        "payouts_enabled": payouts_enabled,
        "transfers_capability": transfers_cap,
        "disabled_reason": disabled_reason,
        "currently_due": currently_due,
        "pending_verification": pending_verification,
    }
