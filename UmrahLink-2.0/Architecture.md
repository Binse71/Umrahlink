# Architecture — Umrah Link 2.0
## Current baseline (verified local workspace)
- **Frontend:** Next.js 14.2.16, React 18, TypeScript (`/frontend`).
- **Backend:** Django 4.2 + Django REST Framework (`/backend`), with `accounts`, `marketplace`, `bookings`, `messaging`, `disputes`, `notifications`, `payouts`, and `core` (`/api/v2/` shared Phase 4 infrastructure: division memberships, private document signed URLs, append-only ledger, withdrawals, stdlib TOTP 2FA, and security audit trail).
- **Payments:** `backend/bookings/stripe_gateway.py` (Stripe Checkout & webhooks via stdlib HTTP/HMAC; legacy `pesapal.py` removed).
- **Database & Deployment:** PostgreSQL support (`DATABASE_URL`), **Vercel serverless deployment configuration** (`backend/vercel.json` → `backend/api/index.py`).
- **Out of scope:** Existing `ios/` application and `UmrahLink-iOS-Xcode.zip` remain untouched.

## Target architecture
```mermaid
flowchart TD
  C[Customer / Provider] --> W[Next.js public website]
  S[Privileged staff - 2FA] --> A[Private admin portal: admin.linkumrah.com]
  W --> API[Django REST API]
  A --> API
  API --> U[Umrah module]
  API --> L[Learn module]
  API --> R[Requests module]
  U --> CORE[Shared identity finance support messaging]
  L --> CORE
  R --> CORE
  CORE --> DB[(PostgreSQL)]
  CORE --> STRIPE[Stripe]
  L --> MEET[Google Calendar / Meet]
  CORE --> JOBS[Background jobs / outbox]
  CORE --> FILES[Private file storage]
```

## Boundaries
Modular monolith first; no unnecessary microservices or framework replacement. Separate domain models and transition services; shared identity, verification, ledger, payment adapter, messaging, notifications, support, and audit. Private staff frontend operates at `admin.linkumrah.com` (separate from public Next.js routes, protected by server-side authorization, cookie/session isolation, and **mandatory staff 2FA**). Existing Umrah routes remain functional; proposed `/umrah`, `/learn`, `/requests`, and shared `/dashboard`.

## Financial architecture
Stripe Checkout and signed webhooks (fail-closed, deduplicated by `stripe_event_id`, amount/currency verified). Unified **8% commission deducted from provider service price** (92% net to provider), with **Stripe processing fees separately disclosed and charged to customers** wherever permitted by law and card-network rules. Immutable ledger and reconciliation tracking `pending`, `available`, `reserved`, `frozen`, `refunded`, and `paid` balances. Stripe Connect/funds flow and manual payout methods (`SAUDI_BANK`, `MPESA`, `USDT`) subject to external verification; do not represent ordinary Stripe balances as escrow. Preserve historical booking and payout records without recalculation.

## Operations
Environment separation, secrets via environment variables (protect `backend/.env.production.local`), HTTPS, automated PostgreSQL backups and restore drills, structured redacted logs, alerts on payment mismatches and job failures. Idempotent background jobs, retry policies, correlation IDs. Select serverless-compatible cron/worker topology before Phase 4.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.


---
## Phase 10.2A Addendum — Unified Account Architecture
Customer and Provider are capabilities on a single standard `accounts.User` identity, governed by `core.ProviderMembership` per division (`UMRAH`, `LEARN`, `REQUESTS`) and `User.active_workspace_mode` (`CUSTOMER` | `PROVIDER`, preference only). Self-transactions (`customer_id == provider_user_id`) are rejected server-side across all divisions.


## Phase 11 Update — Architecture & Design
- Preserves `#FFFFFF`, `#F5F5F7`, `#1D1D1F`, `#06452F`, `#C69A29` palette, Inter + IBM Plex Sans Arabic, and EN/AR RTL.
- Adds `DirectPaymentNotice`, `TwoFactorSetupCard` (QR + 6-digit TOTP + recovery codes), `/support-us`, and `/guide#legal` disclosures.
