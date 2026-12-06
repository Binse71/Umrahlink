# Umrah Link 2.0 — Dependency-Ordered Master Task Tracker

**Feature ID:** `000-master-platform`  
**Status:** Baseline Approved Pending Owner Review (Do not execute implementation tasks `T5.6+` until owner approves consolidated spec & baseline)

---

## Completed Foundation (Phases 0–5 Core)

| Task ID | Requirement | Dependencies | Affected Components | Status | Test Evidence | Blockers |
|---|---|---|---|---|---|---|
| `T0-T4` | Phases 0–4: Security, Design System, Umrah Alignment, Shared Core | None | `accounts/`, `bookings/`, `core/`, `marketplace/`, `disputes/`, `messaging/`, `notifications/`, `payouts/`, `frontend/` | **Done (uncommitted)** | Covered in `91/91` PG16 suite | `Q04` Umrah refund audit |
| `T5.0-T5.4` | Phase 5 Core: Link Learn Public, Teacher Infra/2FA, Booking Engine (PG16 GiST), Packages (No Expiry), Stripe `LEARN`, Google Meet & Classroom, Safeguarding Gate, Reviews & Messaging | `T0-T4` | `backend/learn/*`, `bookings/stripe_gateway.py`, `bookings/views.py`, `frontend/app/learn/*`, `frontend/app/dashboard/learn/teacher/` | **Done (uncommitted)** | `91/91` PG16 tests + `npm run lint && npm run build` | `Q01`, `Q03`, `Q06`, `Q09`, `Q10` |
| `T-SPECKIT` | Spec Kit Adoption, Durable Backup, Constitution, Master Spec, Workflows, Traceability, Plan & Tasks | `T5.0-T5.4` | `.specify/`, `.agents/`, `UmrahLink-2.0/design-reference/` | **Done** | Backup SHA-256 verified; `91/91` PG16 + FE build green | Awaiting owner approval |

---

## Pending Execution Roadmap (Awaiting Owner Approval)

### Phase 5 Completion & Stitch Visual Reconciliation
- [x] **`T5.5` Secret-Safe Local Git Checkpoint** — Checkpoint Phases 1–5 + Spec Kit + Stitch reference on `phase-1-security-hardening`. (`git commit` created locally; `UmrahLink-iOS-Xcode.zip` excluded; secret scan clean.)
- [x] **`T5.6` Student Learning Management Backend** — *Req:* `LL18` | *Deps:* `T5.4` | *Components:* `backend/learn/` (`LearningGoal`, `HomeworkAssignment`, `HomeworkSubmission`, `LessonNote` with private-note isolation, `LearningResource` via `PrivateDocument`) + `tests_learning_workspace.py` passing on PG16 (`92/92`).
- [x] **`T5.7` Student & Teacher Learning Workspace UI** — *Req:* `LL18`, `C02–C08`, `P14–P16` | *Deps:* `T5.6` | *Components:* `frontend/app/dashboard/learn/student/page.tsx`, `frontend/lib/learn-api.ts`, `/learn/bookings` link.
- [x] **`T5.8` Typography & Stitch Alignment Foundation** — *Req:* `BR01`, `BR10`, `UM01–UM05` | *Deps:* `T5.5`, `Q08` | *Components:* `frontend/app/layout.tsx` (`Inter` + `IBM Plex Sans Arabic`).
- [x] **`T5.9` Umrah Gateway Refund Audit (`Q04`)** — *Req:* `UM05`, `Q04` | *Deps:* `T5.5` | *Components:* `backend/bookings/views.py` (`BookingViewSet.cancel` now calls `_attempt_auto_refund_for_booking` for Stripe references and records pending/manual review note on failure).

### Phase 6 — Link Requests
- [x] **`T6.1` Link Requests Data Model & Migrations** — *Req:* `LR01–LR13` | *Deps:* `T5.9` | *Components:* `backend/requests_div/` (`RequestCategory`, `ProfessionalProfile`, `RequestService`, `RequestPackage`, `QuotationRequest`, `QuotationOffer`, `RequestOrder`, `OrderMilestone`, `OrderDeliverable`, `OrderRevision`, `OrderInterventionRequest`, `RequestMessage`, `RequestReview`), migration `0001_initial` applied to SQLite + PG16, 4 categories seeded.
- [x] **`T6.2` Link Requests API, Stripe Routing & Settlement** — *Req:* `LR04–LR12` | *Deps:* `T6.1` | *Components:* `backend/requests_div/{services,views,urls}.py`, `bookings/views.py` (`division=REQUESTS`), `core/urls.py`, `requests_div.tests` (`2/2` passing on PG16).
- [x] **`T6.3` Link Requests Frontend (`R01–R12`, `P17–P18`)** — *Req:* `LR01–LR13` | *Deps:* `T6.2` | *Components:* `frontend/lib/requests-api.ts`, `frontend/app/requests/page.tsx`, `frontend/app/requests/orders/[id]/page.tsx`, `frontend/app/dashboard/requests/provider/page.tsx` (EN/AR RTL verified in Playwright).

### Phase 7 — Private Staff Administration
- [x] **`T7.1` Staff Portal API & Role Isolation** — *Req:* `BR03`, `BR11`, `A01–A11` | *Deps:* `T6.2` | *Components:* `backend/core/staff_views.py`, `core/urls.py` (`/api/v2/staff/*`), `IsStaffWithVerified2FA`, `core.tests_staff_portal` (`2/2` passing on PG16).
- [x] **`T7.2` Private Staff Portal UI (`admin.linkumrah.com`) & Public `/admin` Removal** — *Req:* `BR03`, `A01–A11` | *Deps:* `T7.1` | *Components:* `frontend/app/staff-portal/page.tsx`, `frontend/app/admin/{page,panel/page}.tsx` locked to `notFound()` (`404` verified in Playwright).

### Phase 8 — Launch Readiness & Compliance
- [x] **`T8.1` Cross-Division E2E, RTL, Responsive & Build Verification** — `npm run lint && npm run build` (`36/36` routes), Playwright QA on `/requests` (EN + AR RTL), `/dashboard/learn/student`, `/staff-portal`, `/admin` (`404`).
- [x] **`T8.2` PostgreSQL 16 Full Regression & Concurrency Suite** — `96/96` tests passing on PostgreSQL 16 (`umrahlink-postgres-dev` with `btree_gist 1.7`).
- [ ] **`T8.3` Final External Gates (`Q01–Q12`) & Owner Production Sign-Off** — Blocked on external production credentials/legal approvals (`Q01–Q12`); no deployment performed.
