# Technical design document
## Baseline and scope
Verified local workspace baseline (`main` @ `5b877cc` + local changes; Phase 1 branch `phase-1-security-hardening`): Next.js 14/TypeScript (`/frontend`), Django 4.2/DRF (`/backend`), PostgreSQL support (`DATABASE_URL`), Vercel serverless deployment (`backend/vercel.json`), existing `accounts`, `marketplace`, `bookings`, `disputes`, `messaging`, `notifications`, and `payouts` modules, plus `backend/bookings/stripe_gateway.py`. Note: `ios/` is out of scope and untouched.

## Proposed API contracts
All new endpoints versioned under `/api/v2`; existing contracts unchanged. Use server-side authorization and validation; amounts as decimal strings with currency; timestamps ISO 8601 UTC; pagination and stable error codes. Proposed endpoints:
| Method/path | Purpose | Authorization |
|---|---|---|
| `GET /api/v2/learn/teachers` | Filtered discovery | Public |
| `POST /api/v2/learn/bookings` | Request lesson | Customer |
| `POST /api/v2/learn/bookings/{id}/accept` | Accept | Assigned verified teacher |
| `POST /api/v2/requests/quotes` | Structured quote request | Customer |
| `POST /api/v2/requests/quotes/{id}/offer` | Submit scoped fixed-price offer | Assigned provider |
| `POST /api/v2/requests/orders` | Request fixed-price order | Customer |
| `POST /api/v2/requests/orders/{id}/accept` | Accept | Assigned provider |
| `POST /api/v2/orders/{id}/checkout` | Create Stripe session (92/8 split + disclosed processing fee) | Owning customer |
| `POST /api/v2/payments/stripe/webhook` | Signed events (fail-closed) | Stripe signature |
| `POST /api/v2/requests/orders/{id}/deliver` | Deliver files | Assigned provider |
| `POST /api/v2/requests/orders/{id}/approve` | Approve delivery | Owning customer |
| `POST /api/v2/requests/orders/{id}/request-intervention` | Request 7-day stalled-approval intervention | Assigned provider |
| `POST /api/v2/withdrawals` | Request eligible funds (min $25) | Provider |
| `POST /api/v2/staff/withdrawals/{id}/approve` | Approve payout | Authorized staff (2FA) |

*(Hourly timesheet endpoints are excluded from initial launch.)*

## State and concurrency
Use explicit transition services, `transaction.atomic()`, and `select_for_update()` row locks; reject invalid transitions with `409`. Idempotency keys for checkout, payment events, refunds, and payout actions.
- **Webhook security:** Fail closed when `STRIPE_WEBHOOK_SECRET` is unset; verify `Stripe-Signature` on raw body; no unauthenticated internal event bypass; deduplicate by unique `stripe_event_id`; reconcile `amount_total`, `currency`, and order reference against immutable snapshots before marking paid; never trust browser success redirects.
- **Background jobs:** Use durable outbox/cron compatible with deployment topology to expire unpaid/unaccepted orders, release 3-day eligible balances, and retry notifications.
- **No automatic Requests completion:** 7-day inactivity enables provider intervention request, never automatic fund release.

## Authorization and privacy
Object-level permissions on every order, message, file, and `ChildProfile`. Provider membership approval per division. Staff privileges isolated from public roles, least privilege, mandatory staff 2FA, and immutable `AuditEvent` trail. Private uploads (verification docs, child data, deliverables) via private storage with signed expiring URLs, size/type validation, and malware screening; no sensitive payloads or secrets in logs. Rate-limit auth, quotes, uploads, and webhooks. Google OAuth tokens encrypted and scoped; manual Meet fallback; no platform recording.

## Testing strategy
Unit: decimal rounding, 8% provider commission & dynamic processing fee calculation, discounted package refund math, state transitions, deadlines, cancellation boundaries, settlement, and withdrawal eligibility.
Integration: Stripe test-mode signed events, missing/invalid/expired signatures, missing config fail-closed, duplicates, out-of-order events, mismatched amounts/currencies, failed payments/refunds, concurrent withdrawals, authorization, and file isolation.
End-to-end: each division booking, Arabic RTL, mobile, provider onboarding, 7-day stalled approval dispute, and staff payout.
Regression: existing Umrah routes and historical 4% totals preserved. CI must pass lint, typecheck, migrations, backend tests, and frontend smoke tests before phase approval.

## Failure handling
Payment mismatch goes to reconciliation queue; dispute freezes eligible funds (`frozen` balance); failed payout restores reserved balance through compensating entries; failed meeting generation exposes manual fallback. Never claim escrow or payout support until verified. No secrets in source.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.

## Phase 4 implemented `/api/v2/` shared infrastructure (`core` app)
Implemented in `backend/core/` and mounted under `/api/v2/`:
- `GET/POST /api/v2/memberships/`: Division membership applications (`UMRAH`, `LEARN`, `REQUESTS`) with per-division approval isolation; existing `ProviderProfile` rows deterministically backfilled to `UMRAH` only (`core/migrations/0002_backfill_umrah_memberships.py`).
- `GET/POST /api/v2/verifications/` and `POST /api/v2/verifications/{id}/{approve,reject,suspend}/`: Staff-only verification decisions with `VerificationAuditEvent` trail.
- `GET/POST /api/v2/documents/`, `GET /api/v2/documents/{id}/download-url/`, `GET /api/v2/documents/{id}/download/`: Private uploads validated for extension/size/SHA-256 checksum, UUID-randomized paths, HMAC-signed expiring download URLs, object-level access control, and `DocumentAccessLog`.
- `GET /api/v2/finance/balances/`, `GET /api/v2/finance/ledger/`: Append-only `LedgerEntry` (8% commission / 92% net, `PENDING`/`AVAILABLE`/`RESERVED`/`FROZEN`/`REFUNDED`/`PAID`/`PLATFORM` buckets, idempotency keys, `select_for_update()` locking).
- `GET/POST /api/v2/withdrawals/` and `POST /api/v2/withdrawals/{id}/{approve,reject}/`: $25 minimum withdrawal for `LEARN`/`REQUESTS`, mandatory verified TOTP 2FA (`IsStaffWithVerified2FA`) for staff approval/rejection.
- `GET /api/v2/auth/2fa/status/`, `POST /api/v2/auth/2fa/setup/`, `POST /api/v2/auth/2fa/verify/`: Stdlib RFC 6238 TOTP 2FA (`core/totp.py`).
- `POST /api/v2/auth/sessions/revoke/` and `GET /api/v2/audit/`: Token/session revocation and `SecurityAuditEvent` trail. Session/CSRF cookies hardened (`SESSION_COOKIE_HTTPONLY=True`, `SameSite=Lax`).

## Phase 5.1–5.2 implemented `/api/v2/learn/` endpoints (`learn` app)
- Public read-only: `GET /api/v2/learn/categories/`, `GET /api/v2/learn/teachers/`, `GET /api/v2/learn/teachers/{id}/`, `GET /api/v2/learn/teachers/{id}/availability/` (timezone-converted computed slots).
- Onboarding: `POST /api/v2/learn/apply/register/`, `GET/PATCH /api/v2/learn/teacher/onboarding/`, `POST /api/v2/learn/teacher/onboarding/submit/` (requires mandatory TOTP 2FA, private document upload, and terms acceptance).
- Staff verification (`IsStaffWithVerified2FA`): `GET/RETRIEVE /api/v2/learn/staff/applications/` and `POST .../{review,request-info,approve,reject,suspend}/` (including separate `child_teaching_approved` flag and `TeacherApplicationAuditEvent`).
- Teacher dashboard (`IsApprovedTeacherWith2FA` for publishing/offers/availability): `GET /api/v2/learn/teacher/overview/`, `GET/PATCH /api/v2/learn/teacher/profile/`, CRUD `/api/v2/learn/teacher/qualifications/`, CRUD + `{publish,unpublish,archive}` `/api/v2/learn/teacher/offers/` (blocks `KIDS`/`kids-learning` unless `child_teaching_approved=True`), `/api/v2/learn/teacher/availability/{rules,blocked-dates}/`, and `GET /api/v2/learn/teacher/earnings/`.


---
## Phase 10.2A Addendum — Technical Design
- `core.permissions`: capability + `ProviderMembership` checks replace exclusive `role == CUSTOMER` / `role == PROVIDER`.
- Self-booking/self-purchase/self-review guards enforced in `bookings`, `marketplace`, `learn`, and `requests_div`.


## Phase 11 Update — Technical Design
- New bookings/orders/packages default to `pricing_policy_version="v3_free_direct"` when `FREE_MARKETPLACE_DIRECT_PAYMENTS=True`, blocking legacy service Stripe checkout (`400`) and skipping platform ledger entries.
- Voluntary contributions use `core.PlatformContribution` and `/api/v2/contributions/webhook/` (`metadata.purpose == "PLATFORM_CONTRIBUTION"`), strictly isolated from booking/payout ledgers.
