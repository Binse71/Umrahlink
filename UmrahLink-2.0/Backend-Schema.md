# Proposed backend schema
All names below are proposed, not existing migrations (except existing `accounts`, `marketplace`, `bookings`, `disputes`, `messaging`, `notifications`, and `payouts` models verified in the workspace). Reuse compatible existing models after audit. Use UUID or existing ID convention, UTC timestamps, decimal money, foreign keys and explicit constraints. Preserve historical records; avoid destructive migrations.

| Entity | Key fields and relationships |
|---|---|
| `User` | existing identity (`accounts.User`); public role `CUSTOMER`/`PROVIDER`; staff authorization separate + mandatory staff 2FA |
| `ProviderMembership` | user FK, division (`UMRAH`, `LEARN`, `REQUESTS`), status, verified_at; unique `(user, division)` |
| `Verification` | membership FK, private document references, reviewer, decision, timestamps |
| `ChildProfile` | parent FK, minimal necessary child data, recorded parental consent status; strictly private |
| `TeacherProfile` | membership FK unique, bio, subjects, languages, country, availability, child-screening status, mandatory 2FA |
| `LessonOffer` | teacher FK, duration, price, trial flag, active |
| `AvailabilitySlot` | teacher FK, starts_at, ends_at, status; prevent overlapping confirmed reservations |
| `LessonPackage` / `PackagePurchase` | teacher/customer FK, immutable price & standard unit snapshot, quantity, no fixed expiration (`expires_at` nullable/unused) |
| `PackageEntitlementLedger` | purchase FK, append-only events (`PURCHASE_CREDIT`, `BOOKING_RESERVE`, `BOOKING_RELEASE`, `LESSON_REDEEM`, `REFUND`), invariant `Purchased = Available + Reserved + Redeemed + Refunded` |
| `LessonBooking` | customer/child/teacher/offer FK, slot, status, acceptance/payment deadlines, price snapshot, meeting reference |
| `LearningGoal`/`Homework` | lesson or teacher/student relationship FK, content, status, feedback |
| `ProfessionalProfile` | membership FK unique, provider type, bio, skills, country, availability |
| `PortfolioImage` | profile FK, private upload/public approved asset, caption, sort |
| `ServiceListing` | profile FK, category, title, description, delivery mode, status |
| `ServicePackage` | listing FK, fixed price, deliverables, duration, revisions |
| `QuoteRequest`/`QuoteOffer` | customer/provider FK, scope, attachments, offer version, fixed price, expiry, revisions |
| `ProjectOrder` | customer/provider/listing or quote FK, status, fixed-price snapshot, deadlines, 7-day intervention flag *(no hourly fields at launch)* |
| `Milestone` | order FK, title, status, due date; progress tracking only (not a payment milestone) |
| `Delivery`/`Revision` | order FK, version, private files, submitted_at, decision |
| `Payment` | division/order reference, Stripe session/intent unique, `service_price`, `platform_commission` (8%), `provider_net` (92%), `processing_fee_customer`, `total_charged`, currency, status |
| `PaymentEvent` | `stripe_event_id` unique, gateway event type, processed_at, status, redacted metadata |
| `LedgerEntry` | provider, transaction reference, amount, currency, balance bucket (`pending`, `available`, `reserved`, `frozen`, `refunded`, `paid`), entry type, immutable, idempotency key |
| `Withdrawal` | provider FK, amount (min $25 Learn/Requests), status, payout reference, reviewer, timestamps |
| `Dispute` | order reference, reason (incl. 7-day stalled-approval intervention), status, evidence, freeze reference, resolution |
| `Conversation`/`Message` | order-scoped participants, sender, body, attachments |
| `Review` | completed order reference, customer/provider, stars 1–5, text; unique per eligible order |
| `SupportTicket`/`Notification` | owner, division, status, delivery/read metadata |
| `AuditEvent` | staff actor, action, target, timestamp, redacted changes |

## Constraints and indexes
Unique gateway IDs (`stripe_event_id`), unique idempotency keys, nonnegative monetary amounts, valid currencies, and immutable financial snapshots after acceptance. Valid status transitions enforced in service layer with `select_for_update()`. Index provider/division/status, customer/status, deadlines, settlement eligibility (`available` after 3 days), and event IDs. Enforce order ownership and division membership at API layer. Prevent double booking, duplicate review, duplicate/negative withdrawal, and reuse of refunded package entitlements.

## Migration sequence
Inventory current schema and migration graph; backup and restore-test; add nullable fields/new tables; backfill division identifiers only where deterministic; validate counts and totals; add constraints after validation; keep old API compatibility; rehearse rollback. **Do not recalculate historical fees** (preserve existing historical 4% records). Financial corrections via compensating entries, not deletion.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.

## Phase 4 implemented `core` schema (`core/migrations/0001_initial.py`, `0002_backfill_umrah_memberships.py`)
- `ProviderMembership`: `(user, division)` unique constraint, `status` (`PENDING`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `SUSPENDED`), `verified_at`, `verified_by`, `rejection_reason`.
- `PrivateDocument` & `DocumentAccessLog`: UUID PK, UUID-randomized private storage path (`private_docs/{division}/{category}/...`), `content_type`, `size_bytes`, `sha256_checksum`, `allowed_users` M2M, access audit log.
- `VerificationSubmission` & `VerificationAuditEvent`: `membership` FK, optional `document` FK, reviewer decision trail.
- `LedgerEntry`: append-only (`save()` update and `delete()` blocked with `ValidationError`), `provider`, `division`, `order_reference`, `entry_type`, `balance_bucket`, `amount`, `currency`, unique `idempotency_key`.
- `WithdrawalRequest`: `provider`, `division`, `amount`, `status`, unique `idempotency_key`, `reviewed_by`, `reviewed_at`, `paid_at`.
- `UserTwoFactorConfig` & `SecurityAuditEvent`: stdlib TOTP `secret_key`, `is_enabled`, `is_mandatory`, `verified_at`, and immutable security/financial audit events.


---
## Phase 10.2A Addendum — Schema Changes
- `accounts_user.active_workspace_mode`: `VARCHAR(20)` (`CUSTOMER` | `PROVIDER`, default `CUSTOMER`), reversible migration `accounts/0004_unified_account_workspace.py`.
- `core_providermembership`: unlocked for all standard non-staff users; `SUSPENDED` and `APPROVED` enforced per division.


## Phase 11 Update — Schema Additions
- `bookings.Booking`: added `DIRECT_ARRANGEMENT` escrow status and `v3_free_direct` pricing policy (`bookings/0010`).
- `learn.LessonBooking` & `learn.PackagePurchase`: added `DIRECT_PAYMENT` status and `pricing_policy_version` (`learn/0009`).
- `requests_div.RequestOrder`: added `DIRECT_PAYMENT` status and `pricing_policy_version` (`requests_div/0002`).
- `core.UserTwoFactorConfig`: added `recovery_codes_hashes`; `core.PlatformContribution`: new isolated contribution model (`core/0008`).
