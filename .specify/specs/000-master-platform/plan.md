# Umrah Link 2.0 — Dependency-Ordered Technical Implementation Plan (Phase 5 → Phase 8)

**Feature ID:** `000-master-platform`  
**Spec Reference:** `.specify/specs/000-master-platform/spec.md`  
**Current Branch:** `phase-1-security-hardening` (HEAD `5b877cc`; 175 uncommitted entries including `.agents/`, `.specify/`, and `UmrahLink-2.0/design-reference/`)

---

## 0. Secret-Safe Local Git Checkpoint Proposal (Requires Owner Authorization)

Before beginning Phase 5 completion or Phase 6 implementation, the owner may authorize a **local-only** checkpoint commit on `phase-1-security-hardening` (no push):
1. Verify `.gitignore` excludes `backend/.env*`, `backend/db.sqlite3`, `backend/media/`, `.specify/feature.json`, and any backup archives (note: backups are stored **outside** the repo at `/Users/binse/Desktop/UmrahLink-Backups/master_spec_20261203_005550/`).
2. Review `git status --porcelain` and `git diff --cached` before committing to ensure zero secrets, `.env` files, or private keys are staged (also verify whether `UmrahLink-iOS-Xcode.zip` should be excluded or kept).
3. Create a clean local checkpoint commit (`chore: baseline Phases 1-5 + Spec Kit + Stitch design reference`) so future Spec Kit phases have clean, reversible diffs.

---

## 1. Phase 5 Completion & Stitch Visual Reconciliation

### 1.1 Student Learning Workspace (`C02`–`C08`, `P14`–`P16`)
- **Backend (`backend/learn/`):** Add `LearningGoal`, `HomeworkAssignment`, `HomeworkSubmission`, `LessonNote` (explicit `is_private_teacher_note` flag — strictly excluded from student API serializers), and `LearningResource` (backed by `core.PrivateDocument` with participant-only retrieval).
- **Frontend:** Implement `/dashboard/learn/student` (`C02`–`C08` tabs: Upcoming/History, Purchased Packages & Credits, Goals, Homework/Revisions, Notes/Materials, Progress, Family `LearnerProfile` view-only while `ENABLE_LINK_LEARN_CHILD_BOOKINGS=False`) and Teacher `Students & Learning` tab (`P14`–`P16`) in `/dashboard/learn/teacher`.

### 1.2 Stitch Visual Alignment (Phases 2–5 Surfaces)
- Align `H01`–`H05` (Home, About, Help, Become Provider, Terms), `AU01`–`AU07` (Auth & 2FA), `U01`–`U09` (Umrah Services), and `L01`–`L10` / `C01`–`C09` / `P01`–`P16` with `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/` without altering working business logic, historical records, or Umrah rules.
- Audit Umrah gateway refund execution discrepancy (`Q04`) and confirm typography (`Q08`).

---

## 2. Phase 6 — Link Requests (`requests_div` + `/requests/*`)

### 2.1 Backend (`backend/requests_div/`)
- Reuse `core.ProviderMembership` (`division=REQUESTS`), `core.VerificationSubmission`, `core.PrivateDocument`, `core.finance` (8% commission / 92% provider share), and `bookings/stripe_gateway.py` (`division=REQUESTS` metadata + `StripeWebhookView` routing).
- Models: `RequestCategory` (4 categories), `ProfessionalProfile` (individual/business, skills, image-only portfolio, remote + Saudi on-site flag), `RequestService` & `RequestPackage` (unlimited fixed-price packages, no hourly contracts), `QuotationRequest` & `QuotationOffer` (structured pre-order quotes), `RequestOrder` (24h accept, 24h pay, immutable snapshots), `OrderMilestone` (progress-only), `OrderDeliverable`, `OrderRevision`, `OrderInterventionRequest` (eligible after 7 days of unresolved delivery approval; never auto-releases), `RequestReview`, `RequestMessage`.
- 3-day settlement hold after explicit customer approval (`release_pending_to_available`), `$25` minimum manual withdrawal.

### 2.2 Frontend (`frontend/app/requests/*`, `/dashboard/requests/provider`)
- Implement `R01`–`R12` and `P17`–`P18` matching Stitch blueprints, EN/AR RTL, and responsive mobile/tablet/desktop layouts.

---

## 3. Phase 7 — Private Staff Administration (`admin.linkumrah.com`)

- **Isolation:** Serve staff UI on isolated staff portal routes/host (`admin.linkumrah.com` config), remove public `/admin/*` links/routes from customer-facing navigation, and enforce `IsStaffWithVerified2FA` + granular role permissions on all `/api/v2/staff/*` endpoints.
- **Consoles (`A01`–`A11`):** Sign-in (`A01`), Ops Dashboard (`A02`), Verification Review (`A03`), Users/Providers (`A04`), Withdrawals (`A05`), Disputes & 7-day Interventions (`A06`), Finance Ledger (`A07`), Immutable Audit Logs (`A08`), Staff Roles (`A09`), Access-Restricted Safeguarding Queue (`A10`), Platform Settings & Feature Flags (`A11`).

---

## 4. Phase 8 — Launch Readiness, Verification & Compliance

- Cross-division E2E Playwright browser verification (EN/AR RTL, `320px`/`390px`/`768px`/`1440px`), WCAG 2.2 AA accessibility audit, PostgreSQL 16 concurrency & financial reconciliation audit, security/IDOR/private-file penetration checks, load/performance checks, backup/rollback drill, and external gate (`Q01`–`Q12`) sign-off checklist before any production deployment authorization.
