# Architecture essentials — mandatory guardrails
1. Preserve existing stack, logo (`frontend/public/umrah-link-logo.png`), data, routes, working Umrah flows, and `ios/` (out of scope).
2. Exactly three divisions (Umrah Services, Link Learn, Link Requests) and two public account types (Customer, Provider); staff privileges private at `admin.linkumrah.com` and server-enforced.
3. Provider-controlled prices; unified **8% commission deducted from provider service price** (92% net); separately disclosed customer Stripe processing fees where permitted; decimal arithmetic and immutable accepted snapshots.
4. Stripe is intended payment gateway; no live integration, surcharging, or Connect payout assumptions before verification.
5. Never trust client roles, totals, payment success redirects, or object IDs without server-side authorization.
6. Fail-closed Stripe webhook signature verification; deduplicate by `stripe_event_id`; verify amount/currency; use atomic (`transaction.atomic()` + `select_for_update()`) ledger and payout operations.
7. Link Requests is **fixed-price only at launch** (no hourly/timesheets); **no auto-completion**; 7-day customer inactivity enables provider intervention request; disputes freeze funds.
8. Link Learn parent-managed children, restricted communication, no platform recording (never claim Google Meet recording can be technically prevented), no fixed package expiration (`LL-POL-007`), voluntary vs teacher-failure package refund math (`LL-POL-006`); **teacher 2FA mandatory**; **staff 2FA mandatory**.
9. Preserve existing APIs; additive migrations, tested backups and rollback; no historical fee rewrite.
10. English/Arabic RTL, responsive accessibility (WCAG 2.2 AA), approved palette (`#FFFFFF`, `#F5F5F7`, `#1D1D1F`, `#06452F`, `#C69A29`), and authentic content.
11. No fabricated data, reviews, payment guarantees, or unsupported features.
12. No code changes, commits, branches, deployments, credentials, or live transactions without explicit authorization.

## Remaining external verifications
Stripe Connect eligibility & payout countries, regional customer processing-fee disclosure/surcharging legality, manual payout compliance (`SAUDI_BANK`, `MPESA`, `USDT`), processing-fee refund treatment, child safeguarding laws, and serverless background job/private storage selection. Record outcomes in PRD/TDD before affected implementation.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.


---
## Phase 10.2A Addendum — Unified Account Essentials
2. Three divisions (`Umrah Services`, `Link Learn`, `Link Requests`) with one unified standard user account capable of purchasing across all divisions and applying independently to provide in any combination of divisions; staff privileges remain private at `admin.linkumrah.com`.


## Phase 11 Update
- `FREE_MARKETPLACE_DIRECT_PAYMENTS=True` (0% commission, direct customer-to-provider payments); `CONTRIBUTIONS_LIVE_ENABLED=False` (gated until owner launch readiness); `STRIPE_CONNECT_ENABLED=False`.
