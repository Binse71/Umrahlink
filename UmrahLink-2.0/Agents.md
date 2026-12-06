# Antigravity agent instructions
## Current mode: Phase 1 authorized (strict scope)
Read all nine documents before any action. Only execute the explicitly authorized phase. Do not install dependencies, commit, push, deploy, run migrations on production, change Stripe/domain settings, or access production secrets.

## Document precedence
Latest explicit owner instruction wins; PRD defines product, TDD technical contracts, Appflow workflows, Design Brief visual rules, Backend Schema proposed models, Architecture system boundaries, Architecture Essentials guardrails, Implementation Plan phase gates. If inconsistent, stop and ask; never silently choose a conflicting business rule.

## Phase execution rules
Implement only the named phase. Preserve existing behavior, public URLs, and `ios/`. Use minimal additive changes; test locally or staging only; no production credentials. Follow repository conventions and existing test tooling. Do not invent mock production records. Report changed files, migration impact, tests run/results, known failures, and rollback instructions. Stop for approval before committing, pushing, deploying, or starting the next phase.

## Security
Object-level authorization, least privilege, private staff access (`admin.linkumrah.com` + mandatory 2FA), no public admin signup, mandatory signed Stripe webhooks (fail-closed), unique `stripe_event_id` idempotency, decimal money, protected child data and private uploads. Never bypass tests or disable safeguards to make a demo work.

## Completion report template
Phase / approved scope; verified baseline; files changed; migrations; tests actually executed; results; unresolved issues; security/payment implications; rollback; next proposed phase. Explicitly state whether anything was deployed.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.

## Mandatory Global Islamic Imagery Policy
All future phases must enforce the website-wide Islamic imagery policy documented in `Design-Brief.md`:
- Every woman or girl depicted in any website asset must wear a hijab with hair, neck, and shoulders covered and modest, loose-fitting, non-transparent clothing; male subjects must dress modestly.
- Avoid artificial-looking AI imagery, inaccurate Qur'an/Arabic lettering, and unverified stock/real-person likenesses.
- User-uploaded profile photos rely on onboarding guidance and manual staff moderation only (no automated facial analysis; no unconsented digital alteration).
- Preserve the original Umrah Link logo exactly.


---
## Phase 10.2A Addendum — Agent Rules
Agents must never reintroduce mutually exclusive `CUSTOMER` vs `PROVIDER` account restrictions, must enforce division capabilities via `core.ProviderMembership`, and must preserve staff isolation and self-transaction blocks.


## Phase 11 Update
- Agents must enforce `v3_free_direct` (no platform custody of new service funds, no ledger creation for new bookings, and strict isolation of `PlatformContribution` from service bookings/payouts).
