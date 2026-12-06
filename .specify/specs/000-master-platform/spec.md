# Umrah Link 2.0 — Consolidated Master Product Specification

**Feature ID:** `000-master-platform`  
**Branch:** `phase-1-security-hardening` (current branch preserved; no branch switching without owner authorization)  
**Status:** Consolidated Baseline Specification — Pending Owner Approval Before Implementation  
**Authoritative Sources Reconciled:**
1. `UmrahLink-2.0/{PRD.md, TDD.md, Appflow.md, Design-Brief.md, Backend-Schema.md, Implementation-Plan.md, Architecture.md, Architecture-essentials.md, Agents.md}`
2. `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/` (104 screen/board references + `06`–`15` specification docs)
3. Master Spec-Driven Development Directive (2026-12-03) and inspected repository code (`backend/`, `frontend/`)

---

## 1. Platform Identity, Structure & Roles (Non-Negotiable)

- **Divisions (Exactly 3):**
  1. **Umrah Services** (`UMRAH`) — `Umrah Badal`, `Ziyarah Guide`, `Umrah Assistant`
  2. **Link Learn** (`LEARN`) — `Qur'an`, `Arabic`, `English`, `Islamic Studies`, `Kids Learning`, `Other Languages`
  3. **Link Requests** (`REQUESTS`) — `Technology & Development`, `Graphics & Design`, `Writing & Translation`, `Digital Marketing`
  - Explicitly excluded: `Explore`, `Shop`.
- **Public Account Roles (Exactly 2):** `CUSTOMER` and `PROVIDER`.
  - Teachers, freelancers, and professional businesses are provider types under `core.ProviderMembership` (independent per-division onboarding, verification, and approval).
  - Students are `CUSTOMER` accounts; children are private parent-managed `learn.LearnerProfile` records, never independent public accounts or inboxes.
- **Private Staff Administration:** Isolated staff portal targeting `admin.linkumrah.com` (domain pending verification), mandatory staff TOTP 2FA (`IsStaffWithVerified2FA`), no public staff registration or navigation link.

---

## 2. Design System & Localisation

- **Authoritative Visual Reference:** `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/`. Stitch HTML is a visual/workflow reference, not production code.
- **Brand & Palette:** Original Umrah Link logo (`frontend/public/umrah-link-logo.png`, `umrah-link-logo-transparent.png`); `#FFFFFF` (White), `#F5F5F7` (Soft Grey), `#1D1D1F` (Graphite), `#06452F` (Forest Green), `#C69A29` (Gold).
- **Typography:** `Inter` (English) and `IBM Plex Sans Arabic` (Arabic) — *Note Gate Q08: Design-Brief.md cites system fonts while later Phase 5.6/Stitch uses `Inter`; provisionally `Inter` + `IBM Plex Sans Arabic` pending Q08 confirmation.*
- **Localisation & Accessibility:** Complete EN/AR copy with full `dir="rtl"` / `dir="ltr"` parity, responsive `320px`–`1440px+`, WCAG 2.2 AA target.
- **Imagery & Authenticity Policy:** All platform-controlled imagery of women/girls must depict hijab and modest loose-fitting clothing; male subjects modest. Never alter user-uploaded photos without consent. Zero fabricated reviews, ratings, providers, or metrics.

---

## 3. Domain Functional Requirements

### 3.1 Shared Accounts & Security (`BR02–BR04`, `BR11`)
- Customer & Provider registration, sign-in/out, email verification, password recovery, session revocation, account settings, TOTP 2FA (mandatory for Link Learn teachers and Staff; optional for customers and other providers).
- Unified `core.ProviderMembership` per division (`UMRAH`, `LEARN`, `REQUESTS`) with independent verification (`core.VerificationSubmission`) and private document storage (`core.PrivateDocument`, never public URLs).
- Reporting, blocking, notifications (`notifications`), and support escalation.

### 3.2 Umrah Services (`UM01–UM05`, Preserved)
- Services: `Umrah Badal`, `Ziyarah Guide`, `Umrah Assistant`.
- Preserve existing Badal intake validation (reason `sick`/`elderly`/`deceased`, beneficiary, payer, relationship), 4-stage Badal proof videos (`Miqat`, `Tawaf`, `Sa'ii`, `Cutting Hair`), dual customer+provider completion confirmations, existing Umrah cancellation/refund rules, and historical 4% vs. new 8% pricing-policy snapshots.
- Do **not** import Link Learn deadlines (`4h`/`6h`/`24h`/`72h`), cancellation tiers, or `$25` payout minimum into Umrah Services.
- Align existing Umrah pages visually with Stitch `U01–U09` and audit gateway refund execution discrepancy at `Q04`.

### 3.3 Link Learn (`LL01–LL20`)
- **Discovery (`L01–L03`):** 6 subjects, horizontal teacher cards, filters (subject, price, gender, language, country, availability, rating), full teacher profile with live availability slots.
- **Booking & Deadlines (`LL04`, UTC):** `>=4h` lead time; acceptance `min(created+24h, start-90m)`; payment `min(accepted+6h, start-1h)`; PostgreSQL `EXCLUDE USING gist` slot-overlap protection for both teacher and student.
- **Trials (`LL05`):** 1 free trial per student–teacher relationship (`learn.FreeTrialEligibility`), no card required, reserved at request, restored on rejection/expiry/teacher cancel, consumed on completion/verified student no-show.
- **Classroom (`LL13`, `L06`):** Hybrid Google Meet (Calendar API OAuth when configured + validated `https://meet.google.com/...` manual fallback). No custom video or recording. Join click alone is not proof of attendance.
- **Completion, No-Show & Settlement (`LL08`, `LL14`):** Teacher completion confirmation -> `48h` dispute window -> `72h` settlement hold from `max(end_utc, teacher_confirmed_at)`; disputes freeze settlement; no-show requires `20m` wait + timestamped evidence.
- **Cancellations & Rescheduling (`LL06`, `LL07`, `LL09`):** Student cancel (`>=24h` 100%, `12h–24h` 50% with 92/8 split on retained, `<12h` 0%); teacher cancel/no-show 100%; max 2 completed student reschedules (`>=24h` free; late preserves cancellation lock).
- **Packages (`LL10–LL12`):** No fixed expiration (`LL-POL-007`), append-only `PackageEntitlementLedger` (`Purchased = Available + Reserved + Redeemed + Refunded`), voluntary refund `max(0, original_price - completed * standard_unit - prior_deductions)`, teacher-termination refund `unused * (original_price / total_lessons)`.
- **Student Learning Workspace (`LL18`, `C02–C07`, `P14–P16`):** *Currently partially implemented* — complete upcoming/history, packages/credits, teacher-defined goals, homework submissions/revisions, progress tracking, student-visible feedback vs. private teacher notes, and protected learning resources (`PrivateDocument`).
- **Family Learning (`LL16–LL17`, `C08`):** Parent-owned `LearnerProfile`, parent-controlled bookings/payments/messaging, separate `teacher.child_teaching_approved` screening. Keep `ENABLE_LINK_LEARN_CHILD_BOOKINGS=False` until `Q09` safeguarding sign-off.

### 3.4 Link Requests (`LR01–LR13`, Phase 6)
- **Categories (`LR01–LR02`):** `Technology & Development`, `Graphics & Design`, `Writing & Translation`, `Digital Marketing`; worldwide remote + Saudi-only on-site (`Q05`).
- **Discovery & Profiles (`LR03–LR05`):** Individual & verified business providers; filters (category, price, rating, language, country, delivery time, provider type); skills, experience, image-only portfolio, verified reviews; fixed-price services & unlimited packages only (no hourly contracts).
- **Direct Order & Custom Quote (`LR06–LR07`):** Direct fixed-price order (`24h` provider response, `24h` customer payment before work starts) and structured pre-order quotation (scope, deliverables, price, revisions, delivery period, expiry — no open pre-payment chat).
- **Project Workspace (`LR08–LR12`, `R08–R12`):** Requirements, progress-only milestones (no milestone payments), protected file exchange, deliverable versions, revision requests, hybrid Meet, explicit customer completion approval (**never** auto-complete), 7-day stalled-approval intervention request (staff review, never auto-release), 3-day post-approval settlement hold, `$25` minimum manual withdrawal.

### 3.5 Financial Infrastructure (`BR05–BR09`)
- Preserve `bookings/stripe_gateway.py` (UK entity/Stripe account); extend via `division` metadata routing.
- **8% provider-deducted commission / 92% provider gross share** on new transactions across all 3 divisions; historical Umrah records untouched.
- **Model A** default (`92% - actual processing fee`; platform absorbs non-refundable processing fee on full refunds); **Model B** gated behind `Q01`.
- Immutable `core.LedgerEntry` (`PENDING`, `AVAILABLE`, `RESERVED`, `FROZEN`, `REFUNDED`, `PAID`, `PLATFORM`), manual staff approval for `WithdrawalRequest` (`$25` min for Learn/Requests), live payouts disabled until `Q03`.

### 3.6 Private Staff Administration (`BR03`, `BR11`, `A01–A11`, Phase 7)
- Separate `admin.linkumrah.com` host (or isolated staff portal surface) with mandatory staff TOTP 2FA and strict server-side `IsStaffWithVerified2FA` + granular role permissions; remove public `/admin/*` exposure.
- Full operational consoles: dashboard, customers, providers, division approvals, ID/qualification/business verification, service moderation, bookings/orders/lessons, family safeguarding queue (access-restricted), disputes/7-day interventions, refunds, ledger inspection, withdrawal approvals, support, review moderation, immutable audit logs, security/feature flags, platform settings.

---

## 4. Document Contradictions & Unresolved Gates (`Q01–Q12`)

| Topic | Source Conflict / Gap | Resolution / Gate |
|---|---|---|
| **English Typography** | `Design-Brief.md` cites system fonts vs. Stitch/Directive specifies `Inter` | Use `Inter` + `IBM Plex Sans Arabic` provisionally; confirm at **Q08** |
| **Package Expiration** | Legacy `Implementation-Plan.md` bullet vs. Revision 3 `LL-POL-007` | **Resolved:** No fixed expiration (`LL-POL-007` wins) |
| **Umrah Gateway Refunds** | Legacy `bookings/views.py` cancel sets refunded state without verified gateway refund parity in all paths | Audit & reconcile at **Q04** before Phase 5/8 sign-off |
| **External & Policy Gates** | `Q01`–`Q12` (Model B legality, partial-refund expense split, payout corridors `SAUDI_BANK`/`MPESA`/`USDT`, Umrah refund mapping, Requests on-site/extra-scope, Learn 48h dispute anchor & trial messaging, Requests 24h/7d clock anchors, Typography/assets, Child safeguarding activation, Google OAuth verification, Original 148-section prompt recovery, Storage/file limits/retention/SLA) | Preserved as explicit gates; do not invent policies or activate gated features |


## Phase 11 Addendum — Free Marketplace & Voluntary Support
- **FR-11-01 (Zero-Commission Direct Bookings):** New Umrah, Link Learn, and Link Requests bookings/orders/packages default to `v3_free_direct` (`0%` commission, `DIRECT_ARRANGEMENT` / `DIRECT_PAYMENT`), confirming directly on provider acceptance without platform Stripe checkout or ledger liabilities.
- **FR-11-02 (Voluntary Contributions):** `/support-us` (`GET /api/v2/contributions/config/`, `POST /api/v2/contributions/checkout/`, `POST /api/v2/contributions/webhook/`, `GET /api/v2/staff/contributions/`) handles isolated commercial support contributions, gated by `CONTRIBUTIONS_LIVE_ENABLED`.
- **FR-11-03 (2FA QR & Recovery):** `UserTwoFactorConfig.recovery_codes_hashes` + `TwoFactorSetupCard` provide scannable QR setup, copyable key, 6-digit verification, and 8 one-time recovery codes.
