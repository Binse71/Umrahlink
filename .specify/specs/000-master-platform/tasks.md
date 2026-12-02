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
- [ ] **`T5.5` Secret-Safe Local Git Checkpoint** *(Requires Owner Auth)* — Checkpoint Phases 1–5 + Spec Kit + Stitch reference on `phase-1-security-hardening`.
- [ ] **`T5.6` Student Learning Management Backend** — *Req:* `LL18` | *Deps:* `T5.4` | *Components:* `backend/learn/` (`LearningGoal`, `HomeworkAssignment`, `HomeworkSubmission`, `LessonNote` with private-note isolation, `LearningResource` via `PrivateDocument`) + tests on PG16.
- [ ] **`T5.7` Student & Teacher Learning Workspace UI** — *Req:* `LL18`, `C02–C08`, `P14–P16` | *Deps:* `T5.6` | *Components:* `frontend/app/dashboard/learn/student/page.tsx`, `frontend/app/dashboard/learn/teacher/page.tsx`, Stitch alignment + Playwright RTL/E2E.
- [ ] **`T5.8` Stitch Visual Alignment (Home, Auth, Umrah, Shared)** — *Req:* `BR01`, `BR10`, `UM01–UM05` | *Deps:* `T5.5`, `Q08` | *Components:* `frontend/app/{page,umrah,marketplace,signin,signup/*,bookings/*}/` aligned to `H01–H05`, `AU01–AU07`, `U01–U09` + Playwright visual verification.
- [ ] **`T5.9` Umrah Gateway Refund Audit (`Q04`)** — *Req:* `UM05`, `Q04` | *Deps:* `T5.5` | *Components:* `backend/bookings/views.py`, `bookings/tests.py` + audit report.

### Phase 6 — Link Requests
- [ ] **`T6.1` Link Requests Data Model & Migrations** — *Req:* `LR01–LR13` | *Deps:* `T5.9`, `Q05`, `Q07` | *Components:* `backend/requests_div/` (`RequestCategory`, `ProfessionalProfile`, `RequestService`, `RequestPackage`, `QuotationRequest`, `QuotationOffer`, `RequestOrder`, `OrderMilestone`, `OrderDeliverable`, `OrderRevision`, `OrderInterventionRequest`).
- [ ] **`T6.2` Link Requests API, Stripe Routing & Settlement** — *Req:* `LR04–LR12` | *Deps:* `T6.1` | *Components:* `backend/requests_div/{views,services,serializers}.py`, `bookings/views.py` (`division=REQUESTS`), `core/finance.py`, PG16 tests.
- [ ] **`T6.3` Link Requests Frontend (`R01–R12`, `P17–P18`)** — *Req:* `LR01–LR13` | *Deps:* `T6.2` | *Components:* `frontend/app/requests/*`, `frontend/app/dashboard/requests/provider/page.tsx`, EN/AR RTL + Playwright E2E.

### Phase 7 — Private Staff Administration
- [ ] **`T7.1` Staff Portal API & Role Isolation** — *Req:* `BR03`, `BR11`, `A01–A11` | *Deps:* `T6.2` | *Components:* `backend/core/`, `staff/` API endpoints with `IsStaffWithVerified2FA`, immutable `SecurityAuditEvent`, isolated Safeguarding (`A10`) permissions.
- [ ] **`T7.2` Private Staff Portal UI (`admin.linkumrah.com`) & Public `/admin` Removal** — *Req:* `BR03`, `A01–A11` | *Deps:* `T7.1` | *Components:* Dedicated staff portal UI matching `A01–A11`, remove public `/admin/*` exposure, Playwright RBAC/2FA tests.

### Phase 8 — Launch Readiness & Compliance
- [ ] **`T8.1` Cross-Division E2E, RTL, Responsive & WCAG 2.2 AA Audit** — *Deps:* `T5.8`, `T6.3`, `T7.2`.
- [ ] **`T8.2` Financial Reconciliation, Load/Security Hardening & Rollback Drill** — *Deps:* `T8.1`.
- [ ] **`T8.3` Final External Gates (`Q01–Q12`) & Owner Production Sign-Off** — *Deps:* `T8.2` + external credentials/legal approvals.
