# Umrah Link 2.0 — Data Model, API, State & Security Reference

**Spec Reference:** `.specify/specs/000-master-platform/spec.md`

---

## 1. Backend Application & Data Model Inventory

| Django App | Key Models | Purpose |
|---|---|---|
| `accounts` | `User` (`CUSTOMER`, `PROVIDER`, `ADMIN`), `ProviderProfile` | Core identity & legacy Umrah provider profile |
| `core` | `ProviderMembership`, `VerificationSubmission`, `PrivateDocument`, `LedgerEntry`, `WithdrawalRequest`, `UserTwoFactorConfig`, `SecurityAuditEvent` | Shared multi-division provider state, private storage, immutable financial ledger, 2FA, audit log |
| `marketplace` | `Service`, `ProviderAvailability` | Umrah Services catalog & slots |
| `bookings` | `Booking`, `BookingUmrahBadalEvidence`, `BookingStatusEvent`, `PaymentWebhookEvent` | Umrah booking lifecycle, 4-stage Badal proof, Stripe gateway (`stripe_gateway.py`) & webhook router |
| `learn` | `LearningCategory`, `TeacherProfile`, `TeacherQualification`, `LessonOffer`, `TeacherAvailabilityRule`, `TeacherBlockedDate`, `TeacherApplicationAuditEvent`, `LessonBooking`, `BookingStatusEvent`, `LessonRescheduleRequest`, `FreeTrialEligibility`, `LessonAttendanceEvidence`, `PackagePurchase`, `PackageEntitlementLedger`, `LearnPaymentTransaction`, `LearnDispute`, `TeacherGoogleAuth`, `LessonMeeting`, `LearnerProfile`, `LearnReview`, `LearnMessage` | Complete Link Learn marketplace, PG16 GiST concurrency, packages, Stripe `division=LEARN`, Google Meet, safeguarding, reviews, messaging |
| `messaging` / `disputes` / `notifications` / `payouts` | `Thread`, `Message`, `Dispute`, `DisputeEvidence`, `Notification`, `Payout` | Shared messaging, Umrah disputes/evidence, division-tagged notifications, legacy payouts |
| `requests_div` *(Phase 6)* | `RequestCategory`, `ProfessionalProfile`, `RequestService`, `RequestPackage`, `QuotationRequest`, `QuotationOffer`, `RequestOrder`, `OrderMilestone`, `OrderDeliverable`, `OrderRevision`, `OrderInterventionRequest` | Fixed-price Link Requests (to be designed & built in Phase 6) |

---

## 2. API Surface Summary

- **Auth & Shared Core:** `/api/auth/*`, `/api/v2/memberships/`, `/api/v2/verifications/`, `/api/v2/documents/`, `/api/v2/finance/{balances,ledger}/`, `/api/v2/withdrawals/`, `/api/v2/audit/`, `/api/v2/auth/2fa/{status,setup,verify}/`, `/api/v2/auth/sessions/revoke/`
- **Umrah Services:** `/api/marketplace/*`, `/api/bookings/*`, `/api/bookings/stripe/webhook/`, `/api/disputes/*`, `/api/messaging/*`, `/api/notifications/*`, `/api/payouts/*`
- **Link Learn (`/api/v2/learn/`):**
  - Public: `categories/`, `teachers/`, `teachers/<id>/`, `teachers/<id>/availability/`, `teachers/<id>/reviews/`
  - Teacher (`IsApprovedTeacherWith2FA`): `apply/register/`, `teacher/{onboarding,onboarding/submit,overview,profile,earnings,qualifications,offers,availability/rules,availability/blocked-dates,bookings,bookings/<id>/respond,bookings/<id>/complete,withdrawals,google/status,google/connect,google/disconnect}/`
  - Student/Participant (`IsAuthenticated`): `bookings/`, `bookings/<id>/`, `bookings/<id>/{cancel,reschedule,checkin,report-noshow,checkout,dispute,meet-link,classroom,review,messages}/`, `reschedules/<id>/respond/`, `packages/`, `packages/<id>/{book,cancel,checkout}/`, `payments/verify/`, `learners/`, `learners/<id>/`
  - Internal Cron (`X-Learn-Cron-Secret` or staff): `internal/{expire-overdue,release-settlements}/`
- **Link Requests (`/api/v2/requests/`, Phase 6):** Discovery, provider onboarding, quotes, orders, workspace, deliverables, revisions, explicit approval, 7-day intervention.

---

## 3. Security & Permission Matrix

| Actor | Public Storefront | Student / Customer Endpoints | Provider / Teacher Endpoints | Private Staff Portal (`admin.linkumrah.com`) |
|---|---|---|---|---|
| **Anonymous** | Read-only (`AllowAny`) | Denied (`401`) | Denied (`401`) | `A01` Login only; zero public signup |
| **Customer** | Read-only | Own bookings/packages/learners/reviews/messages only | Denied (`403`) | Denied (`403`) |
| **Provider (Umrah)** | Read-only | Own customer bookings if any | `IsProviderAccount` + `UMRAH` membership | Denied (`403`) |
| **Provider (Learn)** | Read-only | Own customer bookings if any | `IsApprovedTeacherWith2FA` (`LEARN` approved + verified TOTP) | Denied (`403`) |
| **Staff Admin** | Read-only | Support/dispute read where authorized | Denied provider impersonation | `IsStaffWithVerified2FA` + role scope (`A01`–`A11`, safeguarding `A10` isolated) |

---

## 4. Twelve Owner-Verification & External Dependency Gates (`Q01–Q12`)

| Gate | Description | Current Safe Default / Status |
|---|---|---|
| **Q01** | Model B processing-fee pass-through legality & eligible card networks/currencies | Disabled (`LINK_LEARN_ENABLE_MODEL_B=False`); Model A default |
| **Q02** | Partial-refund Stripe expense allocation & Model B fee refund treatment | Show known service refund; unknown expense treatment gated |
| **Q03** | Payout corridors (`SAUDI_BANK`, `MPESA`, `USDT`), Stripe Connect eligibility, live execution | Live payouts disabled (`LINK_LEARN_LIVE_PAYOUTS_ENABLED=False`) |
| **Q04** | Legacy Umrah cancellation/refund state vs. actual Stripe gateway refund parity | Legacy records preserved; gateway audit pending before launch |
| **Q05** | Link Requests Saudi-only on-site eligibility, cancellation boundaries, extra-scope policy | Gated prior to Phase 6 implementation |
| **Q06** | Link Learn 48h dispute exact anchor, free-trial messaging eligibility, short-lesson no-show | Server-supplied deadlines; no fabricated financial automation |
| **Q07** | Link Requests 24h payment anchor, delivery clock, quote version acceptance, 7d reset rules | Gated prior to Phase 6 implementation |
| **Q08** | English `Inter` vs. system-font confirmation, final logo/imagery & Arabic copy sign-off | `Inter` + `IBM Plex Sans Arabic` provisionally active |
| **Q09** | Child safeguarding screening criteria, consent retention, parent supervision & activation | Server-disabled (`ENABLE_LINK_LEARN_CHILD_BOOKINGS=False`) |
| **Q10** | Google Calendar OAuth app verification & production credentials | Manual `https://meet.google.com/...` fallback active; OAuth env vars empty |
| **Q11** | Reconciliation of original 148-section prompt / truncated Phase 5.6 remainder if needed | Tracked openly; no false completeness claims |
| **Q12** | Private object storage limits, malware scanning, durable job runner, retention & support SLA | Local storage + cron endpoints active; production infra pending Phase 8 |
