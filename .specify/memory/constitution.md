# Umrah Link 2.0 Constitution

**Version:** 1.0.0 | **Ratified:** 2026-12-03 | **Last Amended:** 2026-12-03  
**Spec Kit Version:** `1.4.8.dev0` (source commit `451edb8cbf4cb12cb2971b4de9a0c316ff1d22c9`)  
**Durable Pre-Spec Backup:** `/Users/binse/Desktop/UmrahLink-Backups/master_spec_20261203_005550/`  
**Governing Sources:** `UmrahLink-2.0/{PRD.md, TDD.md, Appflow.md, Design-Brief.md, Backend-Schema.md, Implementation-Plan.md, Architecture.md, Architecture-essentials.md, Agents.md}`  
**Authoritative Visual & Workflow Reference:** `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/`

---

## Core Principles

### I. Brownfield Preservation & Controlled Extension (NON-NEGOTIABLE)
- Preserve the existing **Next.js 14** (`frontend/`) and **Django + PostgreSQL 16** (`backend/`) architecture, existing database records, additive migrations, working Umrah Services flows, Link Learn Phase 5 implementation, and `ios/` (out of scope).
- Preserve the original Umrah Link logo (`frontend/public/umrah-link-logo.png`, `frontend/public/umrah-link-logo-transparent.png`) without distortion or replacement.
- Never replace existing working functionality unnecessarily. Allow controlled, regression-tested extensions to shared modules (`core/`, `bookings/stripe_gateway.py`, `frontend/components/`, `frontend/lib/`) only when required by approved specifications.

### II. Platform Boundaries & Role Isolation (NON-NEGOTIABLE)
- **Three Platform Divisions Only:** `Umrah Services`, `Link Learn`, and `Link Requests`. No `Explore` or `Shop`.
- **Two Public Account Types Only:** `CUSTOMER` and `PROVIDER` (unified multi-division provider onboarding via `core.ProviderMembership`).
- **Private Staff Administration:** Staff accounts are separated from public authentication, accessed exclusively via `admin.linkumrah.com` (Phase 7 target), with mandatory TOTP 2FA (`IsStaffWithVerified2FA`) and no public admin registration or login links.

### III. Financial Integrity & Authorised Stripe Gateway (NON-NEGOTIABLE)
- Preserve `bookings/stripe_gateway.py` as the authorised Stripe payment gateway; never replace Stripe or activate live production payments/withdrawals without explicit owner authorization.
- **8% Provider-Deducted Commission / 92% Provider Net:** Providers set their own prices and discounts; accepted prices and fee rates are snapshotted immutably at booking/order creation. Historical Umrah v1 records must never be recalculated.
- All financial calculations use `Decimal` arithmetic, atomic `transaction.atomic()` + `select_for_update()` locking, fail-closed Stripe webhook signature verification, `stripe_event_id` idempotency, and server-side amount/currency verification.
- Never trust client roles, totals, payment success redirects, or object IDs without server-side authorization.

### IV. Approved Design System, Stitch Reference & Islamic Imagery Policy
- **Authoritative Visual Reference:** `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/` (including `umrah_link_2.0_design_system.md`, `06_prototype_connections_7d6924.md`–`15_requirements_traceability_bf209d.md`, and screen blueprints `h01`–`h05`, `au01`–`au05`, `a01`–`a11`, division flows, dashboards, finance, messaging, and support) governs visual direction and workflow structure across the **entire platform**.
- The Stitch export is a **visual and workflow reference only**, not production code. Broken static export links must not block implementation; Antigravity implements production Next.js navigation, English & Arabic localization, full `dir="rtl"` / `dir="ltr"` parity, and responsive layouts.
- **Palette & Typography:** White (`#FFFFFF`), Light Grey (`#F5F5F7`), Graphite (`#1D1D1F`), Forest Green (`#06452F`), Gold (`#C69A29`); `Inter` + `IBM Plex Sans Arabic`; no gradients, glassmorphism, excessive shadows, or fabricated UI data/metrics.
- **Mandatory Islamic Imagery Policy:** Every woman or girl depicted in platform-created assets must wear hijab (hair, neck, shoulders covered) and modest loose-fitting clothing; male subjects must dress modestly.

### V. Link Learn & Link Requests Approved Policies
- **Link Learn:** No fixed package expiration (`LL-POL-007`); voluntary vs. teacher-termination package refund math (`LL-POL-006`); mandatory teacher TOTP 2FA (`IsApprovedTeacherWith2FA`); 72-hour post-lesson settlement hold (`max(end_utc, teacher_confirmed_at)`); 48-hour dispute window; `$25.00 USD` minimum withdrawal; child bookings server-disabled (`ENABLE_LINK_LEARN_CHILD_BOOKINGS=False`) until explicit owner activation after safeguarding verification.
- **Link Requests (Phase 6):** Fixed-price only at launch (no hourly/timesheets), no auto-completion, 7-day customer inactivity enables provider intervention request, disputes freeze funds, 3-day post-approval settlement hold.

---

## Existing Implementation Baseline (Phases 0–5)

| Phase / Area | Classification | Notes & Evidence |
|---|---|---|
| **Phase 0 — Reconciliation & Governing Docs** | **Implemented and verified** | 9 governing docs in `UmrahLink-2.0/` synchronized with Revision 3 policies |
| **Phase 1 — Security & Stripe Webhook Hardening** | **Implemented and verified** | `bookings/stripe_gateway.py`, fail-closed webhook verification, `stripe_event_id` idempotency, Pesapal removed (`bookings` tests passing on PG16) |
| **Phase 2 — Design System & Homepage / EN-AR RTL** | **Implemented but requiring design alignment** | Approved palette, logo, EN/AR RTL live; will be aligned against full Stitch export (`stitch_umrah_link_marketplace_design_system`) upon master spec review |
| **Phase 3 — Umrah Services Alignment** | **Implemented but requiring design alignment** | 8% commission, fee disclosure, Umrah Badal evidence & regression tests verified; UI subject to Stitch alignment |
| **Phase 4 — Shared Core Infrastructure** | **Implemented and verified** | `core.ProviderMembership`, `PrivateDocument`, `LedgerEntry`, `WithdrawalRequest`, `UserTwoFactorConfig`, `/api/v2/` |
| **Phase 5 — Link Learn (5.0–5.4 Core Engine & UI)** | **Implemented and verified** | Booking engine + PG16 `EXCLUDE USING gist`, no-expiry packages, Stripe `division=LEARN` routing, classroom `/learn/lessons/[id]`, `/learn/bookings`, teacher dashboard, safeguarding gate, reviews, messaging (`91/91` PG16 tests passing) |
| **Phase 5 — Link Learn External Integrations** | **Blocked by external dependencies** | Live Stripe keys, Google Calendar OAuth (`GOOGLE_OAUTH_CLIENT_ID`/`SECRET`), and live automated payouts (`LINK_LEARN_LIVE_PAYOUTS_ENABLED=False`) |
| **Phase 5 — Child Bookings Activation** | **Requiring owner decision** | Server-disabled via `ENABLE_LINK_LEARN_CHILD_BOOKINGS=False` pending owner safeguarding sign-off |
| **Phase 5 — Student Learning Management Polish** | **Partially implemented** | `/learn/bookings` and `/learn/lessons/[id]` implemented; full `/dashboard/learn/student` homework/materials/Stitch alignment pending master spec |
| **Phase 6 — Link Requests** | **Missing** | Not started; awaiting consolidated master product specification |
| **Phase 7 — Private Staff Portal (`admin.linkumrah.com`)** | **Missing** | Public `/admin/*` still exists locally; domain/portal isolation not started |
| **Phase 8 — Launch Readiness & Compliance** | **Missing** | WCAG 2.2 AA audit, load testing, live Stripe/legal/payout verification, rollback drill |

---

## Development Workflow & Governance

- All future specifications (`001-*`, `002-*`, ...) live under `.specify/specs/` and are driven through Spec Kit skills (`/speckit-constitution`, `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, `/speckit-implement`, `/speckit-converge`).
- **Strict Authorization Gate:** Do not commit, push, deploy, modify production databases/credentials, or initiate Phase 6+ without explicit owner authorization.
- Every implementation phase must pass backend tests against **PostgreSQL 16** (`backend/.env.postgres.local`) and `cd frontend && npm run lint && npm run build`.
