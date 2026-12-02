# Umrah Link 2.0 — Complete Master Workflow Catalogue

**Spec Reference:** `.specify/specs/000-master-platform/spec.md`  
**Visual Reference:** `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/` (`06_prototype_connections_7d6924.md`)

---

## Workflow Index

| ID | Workflow Name | Stitch Screens | Target App Routes |
|---|---|---|---|
| `WF-AUTH-01` | Public Discovery & Division Entry | `H01`–`H05` | `/`, `/umrah`, `/learn`, `/requests` (Phase 6), `/guide`, `/learn/teach` |
| `WF-AUTH-02` | Customer & Provider Auth, Recovery & 2FA | `AU01`–`AU07`, `S08` | `/signin`, `/signup/customer`, `/signup/provider`, `/password/forgot`, `/password/reset` |
| `WF-AUTH-03` | Unified Multi-Division Provider Onboarding | `P01`–`P06` | `/dashboard/provider`, `/dashboard/provider/manage`, `/learn/apply`, `/dashboard/learn/teacher` |
| `WF-UMR-01` | Umrah Discovery, Booking & Dual Completion | `U01`–`U09`, `P09` | `/umrah`, `/marketplace`, `/services/[id]`, `/bookings/new`, `/bookings/[id]` |
| `WF-LRN-01` | Link Learn Discovery, Booking & Trial Flow | `L01`–`L05`, `F01`–`F03` | `/learn`, `/learn/teachers`, `/learn/teachers/[id]`, `/learn/bookings`, `/learn/payments/*` |
| `WF-LRN-02` | Link Learn Classroom, Completion, No-Show & Cancel/Reschedule | `L06`–`L08`, `P07`–`P10`, `X02` | `/learn/lessons/[id]`, `/dashboard/learn/teacher`, `/learn/bookings` |
| `WF-LRN-03` | Link Learn No-Expiry Packages & Refund Math | `L09`–`L10`, `F04` | `/learn/teachers/[id]`, `/learn/bookings` |
| `WF-LRN-04` | Student Learning Workspace & Family Safeguarding | `C01`–`C08`, `P14`–`P16`, `S05` | `/dashboard/learn/student` (Phase 5 completion), `/learn/bookings` |
| `WF-REQ-01` | Link Requests Discovery, Direct Order & Custom Quotes | `R01`–`R07`, `P17` | `/requests`, `/requests/services/[id]`, `/requests/orders/[id]` (Phase 6) |
| `WF-REQ-02` | Link Requests Workspace, Revisions, Approval & 7-Day Intervention | `R08`–`R12`, `P18` | `/requests/orders/[id]`, `/dashboard/requests/provider` (Phase 6) |
| `WF-FIN-01` | Checkout, Signed Webhooks, Ledger, Settlement & Withdrawals | `F01`–`F05`, `P11`–`P13` | `/api/bookings/stripe/*`, `/api/v2/learn/*`, `/api/v2/finance/*`, `/api/v2/withdrawals/*` |
| `WF-COM-01` | Scoped Messaging, Notifications, Reviews & Disputes | `S01`–`S07` | `/messages`, `/notifications`, `/disputes`, `/learn/lessons/[id]` |
| `WF-ADM-01` | Private Staff Portal Operations & Safeguarding Queue | `A01`–`A11` | `admin.linkumrah.com` (Phase 7; replacing public `/admin/*`) |

---

## Detailed Workflow Specifications

### `WF-AUTH-02` — Customer & Provider Authentication, Recovery & Mandatory 2FA
- **Actor & Permissions:** Unauthenticated user → `CUSTOMER` or `PROVIDER` (`IsAuthenticated`; TOTP enforced via `IsApprovedTeacherWith2FA` / `IsStaffWithVerified2FA`).
- **Preconditions:** Active email/password; staff accounts blocked from public signup (`AU02`/`AU03`).
- **Entry Point & Screen Transitions:** `H01` → `AU01` (`/signin`) → `AU06` (2FA challenge when required) → `X01` contextual return (`C01` / `P01` / `P03` / originating booking intent); `AU01` → `AU04` (`/password/forgot`) → `AU05` (`/password/reset`).
- **API & DB Operations:** `POST /api/auth/login/`, `POST /api/auth/register/`, `POST /api/auth/password-reset/`, `GET/POST /api/v2/auth/2fa/{status,setup,verify}/`, `POST /api/v2/auth/sessions/revoke/`. Updates `accounts.User`, `authtoken.Token`, `core.UserTwoFactorConfig`, `core.SecurityAuditEvent`.
- **Validation & Security:** Non-enumerating password reset responses; TOTP step-reuse prevention (`last_verified_step`); private `core.PrivateDocument` never exposed publicly; role-safe return redirects.
- **Failure / Expiry / Recovery:** Invalid credentials/TOTP return `400/403` with focus-preserved error; expired session redirects to `AU01` with revalidated `return_to` and clears private state.
- **Acceptance Criteria & Tests:** `AC01`, `AC04`, `AC05`; `accounts.tests` + `core.tests` + Playwright auth/2FA/session expiry tests.

### `WF-AUTH-03` — Unified Multi-Division Provider Onboarding
- **Actor & Permissions:** Authenticated `PROVIDER` (`IsProviderAccount`).
- **Preconditions:** Single shared account; division approval in one division does not grant another (`BR04`).
- **Entry Point & Transitions:** `H04` → `AU03` (`/signup/provider`) or `P02` (`/dashboard/provider/manage`) → `P03` (`/learn/apply` or Requests onboarding) → `P04` (Pending Review) → `P01` (`/dashboard/provider` / `/dashboard/learn/teacher`).
- **API & DB Operations:** `GET/POST /api/v2/memberships/`, `POST /api/v2/verifications/`, `POST /api/v2/documents/`, `/api/v2/learn/teacher/onboarding/*`. Writes `core.ProviderMembership` (`PENDING`/`APPROVED`/`REJECTED`/`INFO_REQUIRED`), `core.VerificationSubmission`, `core.PrivateDocument`, `learn.TeacherProfile`.
- **State Transitions:** `DRAFT` → `SUBMITTED` → `UNDER_REVIEW` → (`INFO_REQUIRED` ↔ `SUBMITTED`) | `APPROVED` | `REJECTED` | `SUSPENDED`.
- **Financial & Security:** No public discovery or offer publishing until `APPROVED` (+ verified 2FA for Learn).
- **Acceptance Criteria & Tests:** `AC06`; `learn.tests.Phase52TeacherInfrastructureTests` + cross-division isolation tests.

### `WF-UMR-01` — Umrah Services Discovery, Booking, Badal Proof & Dual Completion
- **Actor & Permissions:** `CUSTOMER` and approved `UMRAH` `PROVIDER`.
- **Preconditions:** Provider active & available; Umrah Badal requires reason (`sick`/`elderly`/`deceased`), beneficiary name, payer name, relationship (`UM03`).
- **Screen Transitions:** `U01` (`/umrah`) → `U02` (`/marketplace`) → `U03` (`/services/[id]`) → `U04` (`/bookings/new`) → `U05` (`/bookings/[id]`) ↔ `F01` (Checkout) → `U06` (Tracker) → `U07` (4-stage Badal proof) → `U08` (Dual confirmation) or `U09` (Cancel).
- **API & DB Operations:** `/api/marketplace/services/`, `/api/bookings/`, `/api/bookings/<id>/{accept,reject,cancel,confirm-completion,evidence}/`. Writes `bookings.Booking`, `bookings.BookingUmrahBadalEvidence`, `bookings.BookingStatusEvent`.
- **State & Financial Rules:** Preserve existing payment-before-acceptance and acceptance-before-payment support (`Q04`); Badal requires all 4 proof stages (`Miqat`, `Tawaf`, `Sa'ii`, `Cutting Hair`) before completion; both parties must confirm completion; preserve historical 4% records vs. new 8% commission.
- **Acceptance Criteria & Tests:** `AC07`, `AC08`, `AC32`; `bookings.tests` (`BookingPolicyTests`, `UmrahBadalBookingCreationValidationTests`, `UmrahBadalEvidenceWorkflowTests`, `FinancialPolicyAlignmentTests`).

### `WF-LRN-01` & `WF-LRN-02` — Link Learn Booking, Trial, Classroom, Completion & Reschedule/Cancel
- **Actor & Permissions:** `CUSTOMER` (student) and `IsApprovedTeacherWith2FA` (`LEARN` provider).
- **Preconditions:** Teacher `APPROVED` & `is_discoverable`; slot `>= 4h` lead time; adult-only while `ENABLE_LINK_LEARN_CHILD_BOOKINGS=False`; trials limited to 1 per student–teacher relationship.
- **Screen Transitions:** `L01` (`/learn`) → `L02` (`/learn/teachers`) → `L03` (`/learn/teachers/[id]`) → `L04` (Slot/Goal selection) → `L05` (`/learn/bookings` & `P07`) → `F01–F03` (`/learn/payments/*`) → `L06` (`/learn/lessons/[id]`) → `L07` (Completion/No-show) or `L08` (Cancel/Reschedule).
- **API & DB Operations:** `POST /api/v2/learn/bookings/`, `POST /api/v2/learn/teacher/bookings/<id>/respond/`, `POST /api/v2/learn/bookings/<id>/checkout/`, `POST /api/v2/learn/bookings/<id>/{checkin,meet-link,complete,cancel,reschedule,report-noshow,dispute}/`. Writes `LessonBooking` (PostgreSQL `EXCLUDE USING gist` on teacher & student active ranges), `BookingStatusEvent`, `FreeTrialEligibility`, `LessonMeeting`, `LessonAttendanceEvidence`, `LessonRescheduleRequest`, `LearnDispute`.
- **State & Financial Rules:** Independent `booking_status`, `delivery_status`, `payment_status`, `settlement_status`, `dispute_status`; deadlines in UTC (`24h` accept clipped to `start-90m`, `6h` pay clipped to `start-1h`); cancel tiers (`>=24h` 100%, `12h–24h` 50% with 92/8 split, `<12h` 0%; teacher cancel 100%); max 2 student reschedules; `20m` no-show wait; `48h` dispute window; `72h` settlement hold anchored to `max(end_utc, teacher_confirmed_at)`.
- **Acceptance Criteria & Tests:** `AC09`–`AC13`, `AC16`–`AC19`; `learn.tests_bookings`, `learn.tests_pg_concurrency`, `learn.tests_meet`.

### `WF-LRN-03` — Link Learn Packages (No Fixed Expiration) & Refund Math
- **Actor & Permissions:** `CUSTOMER` and `LEARN` `PROVIDER`.
- **Screen Transitions:** `L03` → `L09` (Package offer) → `F01–F03` (Stripe checkout) → `L10` (`/learn/bookings` package ledger) → `L04` (Book credit) or `F04` (Refund preview).
- **API & DB Operations:** `GET/POST /api/v2/learn/packages/`, `POST /api/v2/learn/packages/<id>/{checkout,book,cancel}/`. Writes `PackagePurchase` (no expiry), `PackageEntitlementLedger` (`PURCHASED`, `RESERVED`, `RESTORED`, `REDEEMED`, `REFUNDED`).
- **Financial & Concurrency Rules:** `Purchased = Available + Reserved + Redeemed + Refunded` under `SELECT FOR UPDATE`; remainder cents assigned deterministically to final lesson; voluntary refund `max(0, orig_price - redeemed * std_unit - prior_deductions)`; teacher-termination refund `unused * (orig_price / total_lessons)`.
- **Acceptance Criteria & Tests:** `AC14`, `AC15`; `learn.tests_packages` (including PG16 last-credit race).

### `WF-LRN-04` — Student Learning Workspace & Family Safeguarding (`C02–C08`, `P14–P16`)
- **Actor & Permissions:** `CUSTOMER` (student/parent), `IsApprovedTeacherWith2FA` (teacher), restricted Safeguarding Staff (`A10`).
- **Preconditions:** Teacher–student relationship via confirmed/completed booking; child bookings blocked while `ENABLE_LINK_LEARN_CHILD_BOOKINGS=False`; child teaching requires `teacher.child_teaching_approved=True` and guardian consent.
- **Screen Transitions:** `C01` → `C02` (`/dashboard/learn/student`) → `C03` (Lessons), `C04` (Goals), `C05` (Homework), `C06` (Notes/Materials `X03`), `C07` (Progress), `C08` (Family `LearnerProfile`), `S05` (Safeguarding report); Teacher side `P14–P16`.
- **API & DB Operations:** Existing `/api/v2/learn/learners/` + upcoming Phase 5 completion APIs for goals, homework submissions/revisions, student-visible feedback vs. private teacher notes, and `core.PrivateDocument` learning resources.
- **Acceptance Criteria & Tests:** `AC20`–`AC23`; `learn.tests_phase54` + upcoming Phase 5 learning workspace tests.

### `WF-REQ-01` & `WF-REQ-02` — Link Requests Marketplace, Quotes, Workspace & 7-Day Intervention (Phase 6)
- **Actor & Permissions:** `CUSTOMER` and approved `REQUESTS` `PROVIDER` (individual or verified business).
- **Preconditions:** Fixed-price only (no hourly/milestone payments); worldwide remote or Saudi-only on-site (`Q05`); no workspace/chat/work before confirmed payment.
- **Screen Transitions:** `R01` → `R02` → `R03` → `R04` (Fixed packages) / `R05` (Custom quote) ↔ `P17` → `R06` → `R07` ↔ `F01–F03` → `R08` (Workspace) → `R09` (Delivery/Revisions) / `R10` (Meet) → `R11` (Explicit Approval) or `R12` (Day-7 Intervention) → `S04`/`S06`.
- **State & Financial Rules:** `24h` provider response & `24h` payment deadlines (`Q07`); milestones track progress only; **never** auto-complete; after 7 days of customer inactivity provider may request staff intervention (`A06`); 3-day settlement hold after explicit approval; 8% commission / 92% provider share.
- **Acceptance Criteria & Tests:** `AC24`–`AC27`; Phase 6 backend + PG16 concurrency + Playwright E2E suite.

### `WF-FIN-01` — Stripe Checkout, Signed Webhooks, Immutable Ledger & Withdrawals
- **Actor & Permissions:** `CUSTOMER` (checkout), Stripe webhook (`AllowAny` + fail-closed HMAC signature), `PROVIDER` (`$25` min withdrawal), Staff (`IsStaffWithVerified2FA` manual approval).
- **API & DB Operations:** `bookings/stripe_gateway.py`, `bookings/views.py` (`StripeWebhookView` routing `division=LEARN` / `REQUESTS`), `core.finance` (`record_payment_receipt_and_earning`, `release_pending_to_available`, `release_eligible_learn_settlement`, `freeze_provider_balance`, `record_refund_ledger`), `core.WithdrawalRequest`.
- **Financial & Security Rules:** Model A default; Model B gated (`Q01`); full refund absorbs processing fee at platform cost; `stripe_event_id` deduplication; amount/currency match enforced; live payouts disabled (`Q03`).
- **Acceptance Criteria & Tests:** `AC11`, `AC12`, `AC28`, `AC32`; `bookings.tests.StripeWebhookSecurityTests`, `learn.tests_payments`, `core.tests`.

### `WF-COM-01` & `WF-ADM-01` — Shared Communication, Reviews, Disputes & Private Staff Portal
- **Communication (`S01`–`S07`):** Booking/order-scoped messaging only (`messaging` + `learn.LearnMessage`); parent-only access for child bookings; verified completed-lesson reviews (`learn.LearnReview`); disputes freeze affected settlement.
- **Private Staff Portal (`A01`–`A11`, Phase 7):** Dedicated `admin.linkumrah.com` host + mandatory 2FA; remove public `/admin/*` routes; staff audit log (`core.SecurityAuditEvent`) immutable; safeguarding queue (`A10`) isolated from general finance staff.
- **Acceptance Criteria & Tests:** `AC23`, `AC29`–`AC31`; `disputes.tests`, `messaging.tests`, `learn.tests_phase54`, Phase 7 isolation tests.
