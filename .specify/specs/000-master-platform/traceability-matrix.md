# Umrah Link 2.0 — Requirements Traceability & Implementation Reconciliation Matrix

**Spec Reference:** `.specify/specs/000-master-platform/spec.md`  
**Verification Baseline:** `91/91` Django tests on PostgreSQL 16 (`umrahlink_dev`); `npm run lint && npm run build` (`32/32` static + dynamic routes)

---

## Classification Legend
- **Implemented and verified** — Backed by inspected code + passing automated tests on PostgreSQL 16 / Next.js build.
- **Implemented but requiring visual alignment** — Functional & tested, but UI requires alignment against the full Stitch export (`UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/`).
- **Partially implemented** — Core infrastructure or partial screens exist; missing required sub-features or end-to-end completion.
- **Missing** — Not yet built in `backend/` or `frontend/`.
- **Blocked by external dependency** — Implemented locally/mocked, but live execution requires external credentials/approvals.
- **Blocked by unresolved owner decision** — Gated behind `Q01`–`Q12` owner/legal decisions.

---

## Traceability & Reconciliation Table

| Rule / Req ID | Area / Stitch Screens | Existing App Routes & Backend Modules | Classification | Evidence / Gap Notes |
|---|---|---|---|---|
| `BR01` | 3 Divisions Only (`H01`–`H05`) | `/`, `/umrah`, `/learn`, `/guide`, `/learn/teach` | **Implemented but requiring visual alignment** | `/` & `/umrah` work; `/requests` missing (Phase 6); Stitch alignment pending |
| `BR02`, `BR11` | Shared Auth, Roles, Recovery, 2FA (`AU01`–`AU07`, `S08`) | `accounts/`, `core/` (`/api/auth/*`, `/api/v2/auth/2fa/*`), `/signin`, `/signup/*`, `/password/*` | **Implemented but requiring visual alignment** | `accounts.tests` + `core.tests` pass; Stitch alignment & `AU07` preferences polish pending |
| `BR03` | Private Staff Portal (`A01`–`A11`) | Legacy `/admin`, `/admin/panel` (public routes still present) | **Missing** (Phase 7) | Public `/admin/*` still exists; `admin.linkumrah.com` isolation not yet built |
| `BR04` | Unified Multi-Division Provider (`P01`–`P06`) | `core.ProviderMembership`, `VerificationSubmission`, `PrivateDocument`, `/dashboard/provider/*`, `/learn/apply` | **Implemented and verified** | `learn.tests.Phase52TeacherInfrastructureTests` + `core.tests` pass |
| `BR05`–`BR09` | Stripe Gateway, 8% Commission, Immutable Ledger (`F01`–`F05`, `P11`–`P13`) | `bookings/stripe_gateway.py`, `bookings/views.py`, `core/finance.py`, `learn/payments_service.py` | **Implemented and verified** (mocked Stripe locally) | `bookings.tests` + `learn.tests_payments` pass; live Stripe/Model B/payouts gated (`Q01`–`Q03`) |
| `BR10` | EN/AR RTL, Original Logo, Modest Imagery (`H01`–`H05`) | `LanguageProvider`, `i18n.ts`, `frontend/public/umrah-link-logo.png`, `public/images/` | **Implemented but requiring visual alignment** | EN/AR RTL verified; full Stitch visual & typography (`Q08`) alignment pending |
| `UM01`–`UM05` | Umrah Services, Badal 4-Stage Proof, Dual Completion (`U01`–`U09`, `P09`) | `marketplace/`, `bookings/`, `/umrah`, `/marketplace`, `/services/[id]`, `/bookings/*` | **Implemented but requiring visual alignment** | `bookings.tests` pass; Stitch alignment & gateway refund parity audit (`Q04`) pending |
| `LL01`–`LL03` | Learn Categories, Teacher Discovery & Profiles (`L01`–`L03`) | `learn/` (`LearningCategory`, `TeacherProfile`, `LessonOffer`), `/learn`, `/learn/teachers`, `/learn/teachers/[id]` | **Implemented and verified** | `learn.tests.LinkLearnPublicAPITests` + browser QA pass |
| `LL04`–`LL09` | Learn Booking Engine, PG16 GiST, Trials, Cancel/Reschedule (`L04`–`L08`) | `learn/booking_models.py`, `bookings_service.py`, `booking_views.py`, `/learn/bookings` | **Implemented and verified** | `learn.tests_bookings` + `tests_pg_concurrency` (PG16 `EXCLUDE USING gist`) pass |
| `LL10`–`LL12` | No-Expiry Packages & Voluntary/Teacher Refunds (`L09`–`L10`, `F04`) | `learn/package_models.py`, `packages_service.py`, `package_views.py` | **Implemented and verified** | `learn.tests_packages` (including PG16 last-credit race) pass |
| `LL13` | Hybrid Google Meet & Classroom (`L06`, `P10`, `X02`) | `learn/meet_models.py`, `meet_service.py`, `meet_views.py`, `/learn/lessons/[id]` | **Implemented and verified** (manual + mock OAuth) | `learn.tests_meet` pass; live Google OAuth credentials gated (`Q10`) |
| `LL14`–`LL15` | 48h Dispute, 72h Settlement Hold, `$25` Min Withdrawal (`L07`, `P11`–`P13`) | `learn/payments_service.py`, `core/finance.py`, `/dashboard/learn/teacher` | **Implemented and verified** (live payouts off) | `learn.tests_payments` pass; `48h` exact anchor (`Q06`) & live payouts (`Q03`) gated |
| `LL16`–`LL17` | Family Learning & Child Safeguarding (`C08`, `S05`, `A10`) | `learn.LearnerProfile`, `ENABLE_LINK_LEARN_CHILD_BOOKINGS=False`, `child_teaching_approved` | **Partially implemented** / **Blocked by unresolved owner decision** (`Q09`) | Backend gate + model tested (`learn.tests_phase54`); family UI (`C08`) & `Q09` activation pending |
| `LL18` | Student Learning Workspace: Goals, Homework, Notes, Materials (`C02`–`C07`, `P14`–`P16`) | `/learn/bookings`, `/learn/lessons/[id]` (no `/dashboard/learn/student`, goals/homework/materials models yet) | **Partially implemented** | Booking/package/classroom tabs exist; goals, homework, feedback/private notes, materials missing (Phase 5 completion) |
| `LL19`–`LL20` | Verified Reviews & Confirmed-Booking Messaging (`S01`, `S02`, `S06`) | `learn.LearnReview`, `learn.LearnMessage`, `phase54_views.py`, `messaging/` | **Implemented and verified** (backend); **Partially implemented** (UI) | `learn.tests_phase54` pass; Stitch UI alignment & trial-messaging rule (`Q06`) pending |
| `LR01`–`LR13` | Link Requests: Discovery, Quotes, Workspace, Revisions, 7d Intervention (`R01`–`R12`, `P17`–`P18`) | None yet | **Missing** (Phase 6) | Deferred until owner approves consolidated spec & Phase 6 start |
| `A01`–`A11` | Private Staff Portal, Verification, Ledger, Audit, Safeguarding (`A01`–`A11`) | Legacy `/admin/panel`, `core` viewsets | **Missing** (Phase 7) | Dedicated portal & granular staff permissions deferred to Phase 7 |
| Phase 8 | WCAG 2.2 AA, Load/Perf, Full EN/AR RTL, Live Ops & Rollback Drill | Partial lint/build/tests | **Missing** (Phase 8) | Scheduled after Phases 5–7 |
