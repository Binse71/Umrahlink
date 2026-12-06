# Application flows
## Navigation
Public homepage (`Connecting you to what matters.`) → Umrah Services / Link Learn / Link Requests → discovery → profile or service → sign in as customer → booking. Provider entry → application → staff verification → approved division membership → publish. Private staff portal (`admin.linkumrah.com`) has independent entry with mandatory 2FA and no public navigation link.

## Umrah
Existing marketplace → provider/service → booking request → existing acceptance/payment/fulfillment/completion flow. Preserve current transitions and URLs; audit before altering. Future offers reflect provider-controlled pricing (92% net to provider, 8% commission) + separately disclosed customer Stripe processing fee where permitted.

## Learn
Customer or parent selects teacher, duration and slot/package → request (min 4h lead time) → teacher accepts within 24h or expires → pay within 6h and >=1h before start → confirmed → Meet link automatic/manual → attend (20-min no-show wait) → teacher confirms completion → 48h dispute window / 72h settlement hold → withdrawal (min $25). Purchased packages have no fixed expiration; voluntary package refund deducts completed lessons at original standard unit price, while teacher-caused termination refunds unused discounted value. Parent selects child profile (Phase 5.4) and controls access. Homework and progress stay in platform.

## Requests (Fixed-Price at Launch)
Browse service/provider → select fixed-price package or submit structured quote request → provider returns scoped fixed-price offer (scope/price/revisions/deadline/expiry) → customer accepts offer and submits order → provider accepts within 24h → customer pays within 24h → confirmed workspace and messaging → progress milestones/files → digital or eligible KSA on-site delivery → customer explicitly approves or requests included revision → approved completion → 3-day settlement.
**Stalled approval branch:** If customer neither approves nor requests revisions within **7 days**, provider may request admin intervention (review scope, deliverables, messages, revisions; freeze funds; resolve refund or release). **No automatic completion.**

## Financial flow
Provider service price (100% = 92% provider net + 8% Umrah Link commission) + separately disclosed customer Stripe processing fee (where permitted) → Stripe checkout → signed webhook (deduplicated & amount-verified) → atomic ledger entries → fulfillment → completion → 3-day pending settlement → available balance → withdrawal request ≥ $25 for Learn/Requests → staff approval → payout confirmation. Refunds/disputes adjust ledger via compensating entries. No payout from frozen/reserved funds.

## Staff
Private sign-in at `admin.linkumrah.com` (mandatory 2FA) → role-scoped queue → verify providers, moderate listings, review disputes/stalled-approval evidence, approve withdrawals, manage support and immutable audit history. Sensitive actions require explicit authorization.

## Exceptions
Expired requests release slot/reservation; failed payment stays unpaid; duplicate webhook has no second effect; rejected provider can appeal via support; missing Meet link prompts fallback; unavailable provider cannot accept new work. Preserve existing paid orders when price or availability changes.

## Governing decisions (latest approved)
- Three divisions only: Umrah Services, Link Learn, Link Requests. No Explore or Shop.
- Public roles: customer and provider only. Private privileged staff identities operate separately via `admin.linkumrah.com` with **mandatory 2FA**; no public admin registration or login link.
- Providers set all prices and discounts without platform minimum or maximum; payment processor limits still apply. Snapshot accepted prices.
- Unified **8% commission deducted from provider service price** (92% net to provider); separately disclosed customer Stripe processing fees where permitted. USD for new divisions.
- Preserve existing logo, users, bookings, routes, payment history, working features, and iOS application (out of scope). English/Arabic with full RTL. No implementation or deployment of a phase until explicitly authorized.


---
## Phase 10.2A Addendum — Unified Registration & Workspace Mode Flow
Standard registration creates one unified account. Authenticated users switch between Customer Mode and Provider Mode via `AppTopNav` (`PATCH /api/auth/workspace-mode/`) without signing out, and apply to one or multiple divisions via `/become-provider` (`POST /api/v2/provider/apply/`).


## Phase 11 Update — Application Flow
- Shared booking flow: Request → Provider Accept → Confirmed (no platform checkout) → Messaging & Direct Payment Arrangement → Fulfilment & Completion → Review + optional `/support-us`.
- Link Learn packages: Student requests → Teacher acknowledges direct arrangement & activates via `/api/v2/learn/packages/<id>/activate/`.
