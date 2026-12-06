# Product requirements document — Umrah Link 2.0
Status: approved business direction (Owner Decisions reconciled); technical and external legal/Stripe validation ongoing.

## Objective
Extend the existing pilgrimage marketplace into a unified marketplace for pilgrimage, private tutoring and professional services. Keep one account experience and separate division workflows. Success measures: successful paid bookings, completed orders, provider activation, refund/dispute rates, conversion and support response; establish baseline before setting numerical targets.

## Unified Financial Model
- Unified **8% platform commission** across all three divisions (Umrah Services, Link Learn, Link Requests).
- Commission is **deducted from the provider's service price** (providers receive 92% of the agreed service price before any other legally applicable deductions), not added to the customer's service subtotal and never charged twice.
- **Stripe processing fees** are separately disclosed and charged to customers wherever permitted by applicable laws, payment-network rules, and Stripe's terms (calculated dynamically from verified Stripe pricing, payment method, currency, and restrictions—never hardcoded).
- Preserve all historical bookings, invoices, payment records, fee snapshots, and payout records; never recalculate historical financial transactions.

## Umrah Services
Preserve Umrah Badal, Ziyarah Guide and Umrah Assistant, existing eligibility and booking behavior. Remove platform-controlled service prices for future offers only; providers set all prices without platform minimum or maximum (subject to processor limits). Preserve historical contracts and fees.

## Link Learn
Headline: **Knowledge without borders.**
Private international tutoring: Qur’an, Arabic, English, Islamic Studies, Kids Learning and Other Languages. Horizontal teacher discovery; filters subject, price, gender, language, country, availability and rating. Basic teacher biography/profile; identity and qualification checks and manual approval. Teacher sets duration, availability, trials (max 1 free trial per student–teacher), and packages (no fixed expiration). Manual acceptance within 24h (min 4h lead time); pay within 6h and at least 1h before lesson start. Paid booking unlocks messaging and hybrid Google Meet (automatic via connected teacher calendar, manual fallback). No platform recording (do not claim external Google Meet recording can be technically prevented). Student dashboard includes homework, goals, progress and lesson history.
Parent-managed child profiles: children cannot create independent public accounts; parents manage profiles, bookings, payments, consent records, supervision/joining, and communications; additional teacher screening; no public child profiles or unsolicited teacher-to-child contact; reporting and blocking mechanisms; strict access control and private storage.
Basic teacher dashboard. Teacher confirms completion; 48h dispute window; 72h settlement hold (anchored to later of scheduled end and valid completion confirmation); manual withdrawals minimum $25.
Cancellation policy: >=24h 100% refund, 12–24h 50% refund, <12h none; teacher cancellation/no-show 100% refund or entitlement restoration; verified student no-show (20-min wait + evidence) teacher receives applicable earnings; max 2 student reschedules (>=24h free with teacher consent); technical failures reviewed by admin.
**Package refunds:** Purchased packages have **no fixed expiration**. Voluntary student cancellation deducts completed lessons at the **original standard individual lesson price** from the original package price; teacher-related termination refunds unused purchased value preserving the package discount; refunded entitlements cannot be reused.
Verified written/star reviews; support tickets/email; in-app/email notifications. **Mandatory teacher 2FA.**

## Link Requests
Headline: **One request. Endless possibilities.**
Remote worldwide, eligible on-site professional work in Saudi Arabia. Four categories: Technology & Development, Graphics & Design, Writing & Translation, Digital Marketing. Individual/business providers use same profile structure, professional biography, experience, image-only portfolio, verified badge. Manual identity/business approval; verified providers publish immediately subject to moderation. Service and provider discovery; filters category, price, rating, language, country, delivery time and provider type.
**Fixed-price projects only at initial launch:** supports fixed-price services, custom fixed-price quotations (scope, deliverables, deadline, revisions, expiry), and unlimited provider-defined service packages. **Hourly projects, timesheets, hourly funding, and automatic hourly billing are excluded from initial launch.**
Structured pre-order quotation form; messaging only after confirmed paid order. Manual acceptance within 24h; pay within 24h before work. Hybrid Google Meet. Professional project workspace with files, progress-tracking milestones (not separate milestone payments), and deliverables. Provider sets revision allowances and disclosed cancellation terms subject to law/platform policy. Digital delivery, external links and eligible on-site work.
**Completion & stalled approvals:** Customer must explicitly approve completion; **no automatic completion** (even after inactivity). If a customer fails to approve submitted work or request revisions within **7 days**, the provider may request administrator intervention. Administrators review scope, deliverables, communication history, and revisions, may request additional evidence, temporarily freeze relevant earnings, and resolve the dispute or authorize a refund/release with a full audit trail.
Three-day settlement (begins after approved completion or authorized dispute resolution), $25 minimum withdrawal, manual admin approval. Basic customer/provider dashboards, verified star/written reviews, manual availability, optional provider/customer 2FA. Tickets/email and in-app/email notifications.

## Acceptance
A customer can discover and complete a real transaction in each division; a verified provider can publish and fulfill eligible offers; staff can manage disputes and payouts privately via `admin.linkumrah.com` with mandatory 2FA; historical Umrah records remain intact; all flows work in Arabic and English on mobile and desktop. No fake reviews or claims.

## Remaining External Verifications
Stripe Connect eligibility and country coverage, regional surcharging/processing-fee pass-through legality, lawful payout method verification (`SAUDI_BANK`, `MPESA`, `USDT`), processing-fee refund rules, child protection/safeguarding compliance (COPPA/GDPR-K/KSA PDPL), and Google OAuth verification.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.


---
## Phase 10.2A Addendum — Unified Account & Multi-Division Provider Architecture (Owner-Approved)
- **Supersedes:** Mutually exclusive `CUSTOMER` and `PROVIDER` public account requirement.
- **Unified Account Rule:** Every standard non-staff account has customer purchasing capabilities by default and may independently apply for provider capabilities across `UMRAH`, `LEARN`, and `REQUESTS` (`core.ProviderMembership`). `active_workspace_mode` (`CUSTOMER` | `PROVIDER`) is a persisted UI preference only and never grants permissions. Self-booking, self-purchasing, and self-reviewing are blocked at the backend. Staff portal (`admin.linkumrah.com` / `/staff-portal`) remains strictly isolated with mandatory 2FA.


## Phase 11 Update — Free Marketplace & Direct Payments
- Superseded 8% platform commission for all new transactions (`v3_free_direct`). Providers set prices; customers pay providers directly.
- Added `/support-us` voluntary commercial contribution system (gated by `CONTRIBUTIONS_LIVE_ENABLED`) and preserved legacy `v1`/`v2` financial records.
