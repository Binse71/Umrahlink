# Implementation plan
Every phase requires explicit owner approval before changes and before moving on. No production deployment by default.

| Phase | Deliverables | Exit gate |
|---|---|---|
| **0 Reconciliation** | Read-only current workspace audit, reconciliation matrix, doc change register, risk register | Owner approves decisions and Phase 1 |
| **1 Security & Safety** | Doc sync, recoverable branch, credential protection, Stripe webhook bypass/signature/idempotency/amount fixes, `payouts`/`disputes`/`messaging` test harness, backup/recovery plan | Security, regression tests & Django checks pass |
| **2 Design System** | Approved palette (`#FFFFFF`, `#F5F5F7`, `#1D1D1F`, `#06452F`, `#C69A29`), original logo, typography, RTL, responsive homepage (*"Connecting you to what matters."*) & 3-division nav | Visual & RTL approval |
| **3 Umrah Alignment** | Restyle existing Umrah flows; align future offers to 8% provider-deducted commission, customer processing fee disclosure, and provider pricing freedom; preserve historical records | Regression and price snapshot tests |
| **4 Shared Core** | `ProviderMembership`, `Verification`, `/api/v2/` payments, immutable ledger (`pending`/`available`/`reserved`/`frozen`/`refunded`/`paid`), private file storage, background jobs, 2FA infrastructure | Security and reconciliation tests |
| **5 Link Learn** | Teacher discovery, offers/packages, discounted package refunds, parent-managed `ChildProfile`, Google Meet OAuth + fallback, homework/goals, mandatory teacher 2FA, 3-day settlement | Full lesson lifecycle & safeguarding review |
| **6 Link Requests** | Fixed-price listings, custom quotes, project workspace, progress milestones, deliverables/revisions, explicit customer approval, 7-day stalled-approval intervention, 3-day settlement | Full fixed-price lifecycle & intervention tests |
| **7 Private Staff Portal** | Separate `admin.linkumrah.com` portal with mandatory 2FA, remove public `/admin/*` routes, verification queues, disputes/freeze, withdrawals, support, immutable audit | Privilege isolation & payout tests |
| **8 Launch Readiness** | Accessibility (WCAG 2.2 AA), Arabic RTL QA, security/load/regression, live Stripe/legal/payout verification, rollback drill | Explicit production authorization |

## Working method
For each phase present file list, migration impact, test plan and risks before edits. Small reversible commits after authorization; feature flags for incomplete divisions. Report tests actually run and failures. Never push, deploy or change credentials without explicit permission. Roll back using tested procedures; avoid destructive schema reversal after real transactions.

## External Dependencies
Stripe Connect eligibility & payout countries, regional processing-fee pass-through legality, manual payout method compliance (`SAUDI_BANK`, `MPESA`, `USDT`), Google OAuth verification, email delivery, private file storage, background job runner for serverless topology, child safeguards, legal terms and refund policies. Block affected features until resolved. No invented timelines or cost promises.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.

## Phase 5.0 Readiness & Link Learn Subphase Plan (5.1–5.5)
- **Phase 5.1 — Public-Facing Experience:** `/learn` landing (*"Knowledge without borders"*), 6 categories (Qur'an, Arabic, English, Islamic Studies, Kids Learning, Other Languages), teacher discovery (`/learn/teachers`), horizontal teacher cards, teacher profile (`/learn/teachers/[id]`), English & Arabic RTL.
- **Phase 5.2 — Teacher Infrastructure:** Teacher onboarding, `LEARN` division verification, qualifications (`PrivateDocument`), subjects/languages, teacher-defined prices (individual, trial, packages with no fixed expiration), availability & timezone management, teacher dashboard (`/dashboard/learn/teacher`), mandatory teacher TOTP 2FA (`IsApprovedTeacherWith2FA`).
- **Phase 5.3 — Booking, Payments & Classroom:** Manual teacher acceptance (24h deadline), 6h student payment deadline (always before start), double-booking prevention (`select_for_update()` + slot lock), Stripe test payments (8% provider-deducted commission), Google Meet Calendar API + manual fallback (no recording), confirmed-booking-only messaging, lesson completion, cancellations/refunds, 3-day settlement (`release_eligible_learn_settlement`), disputes/freezes.
- **Phase 5.4 — Student & Family Experience:** Student dashboard (`/dashboard/learn/student`), upcoming/completed lessons, homework, teacher-defined goals, progress tracking, protected materials (`PrivateDocument` signed URLs), package tracking, parent-managed `ChildProfile`, parent-supervised communications, child-screening status, verified reviews.
- **Phase 5.5 — Integration Testing:** End-to-end teacher, student, parent workflows, payment reconciliation, booking concurrency, child safeguarding, responsive & Arabic RTL QA, and Umrah regression suite.
- **Unresolved Business Policies Requiring Owner Approval:** (1) Unused/expired package refund & proration policy, (2) Lesson completion dispute window & no-show rules, (3) Free trial booking frequency/abuse limits, (4) Child safeguarding screening criteria & parent consent retention rules.


---
## Phase 10.2A Addendum — Implementation & Testing Plan
Completed Phase 10.2A replaces exclusive role checks with capability/membership authorization, adds unified registration, `/become-provider`, mode switcher, self-transaction guards, and verifies both PostgreSQL 16 and PostgreSQL 17 test compatibility.


## Phase 11 Update
- Executed strategic pivot to 0% commission direct-payment marketplace (`v3_free_direct`) + isolated `PlatformContribution` (`/support-us`), preserving legacy `v1`/`v2` financial records.
