# Antigravity handover — gated implementation contract

Umrah Link · Design specification v1.0 · 2 December 2026

Status: prepared for owner design review; not implementation or launch approval.

## Status and authorization boundary
This is a prepared handover template, not an instruction to execute now. Antigravity remains paused during design review. No owner-approved prototype links or final phase authorization exist in this package. The owner must attach reviewed design evidence and explicitly name the implementation phase before work starts. Design coverage of Phases 5/6/7 does not authorize implementing them together.

Preserve existing local work. Do not reset, rebuild from scratch, replace frameworks, discard untracked work, recreate Stripe or rewrite historical contracts. No GitHub actions, commits, pushes, deployment, production database access, live financial transactions, live payouts, credential changes or child activation are authorized by this handover. Existing iOS application remains out of scope.

## Required handover inputs
| Input | Required status |
|---|---|
| All ten package files at one revision | Present, version 1.0 |
| Original logo and approved current-site screenshots | Owner-supplied asset baseline; confirm Q08 |
| Actual Stitch project/export and frame manifest | Not generated; required before implementation approval |
| Connected J01–J12 journeys and variant links | Not generated; require evidence from 06/07 |
| Owner AC case outcomes and unresolved gate log | Not run; required |
| Explicitly authorized implementation phase and scope | Not granted |
| Original 148-section prompt/full Phase 5.6 remainder | Missing evidence Q11; recover and reconcile before claiming Phase 5 closure |
| Current repository baseline / recovery plan | Must be established when implementation authorized |

## Copyable handover instruction — use only after owner approval
Implement the approved Umrah Link design revision attached to this handover, only within the separately authorized phase. Read all nine existing governing documents, Architecture Revision 3, this ten-document package, the owner issue/decision log and the original Phase 5 requirements if recovered. Latest explicit owner decisions win; where the package marks a gate, do not invent an answer. Inspect implementation before declaring a feature missing.

Project reference: `/Users/binse/Desktop/Projects/UMRAH--LINK`. Previously reported branch: `phase-1-security-hardening`; verify actual branch and local changes, do not assume it. Existing stack documented as Next.js/TypeScript and Django/DRF with PostgreSQL and shared domain modules; preserve it. No code, configuration or data changes have been made by this design-package task.

Create a requirement-to-implementation matrix before edits. Each requirement needs: rule ID, screen/state, existing route/component/API/service/model, current status, proposed minimal change, migrations/data impact, permission boundary, relevant test, owner gate and acceptance evidence. Status choices: complete and verified; implemented but unverified; partial; missing; external dependency; owner/policy gate. Do not equate a rendered page, model file or historical passing report with complete functionality.

Use existing shared identity, membership verification, private files, finance ledger, Stripe adapter, messaging, support, notifications and audit infrastructure. Keep public Customer/Provider roles and separate privileged staff. Add or extend only what the authorized scope needs; do not import generated Stitch code wholesale or replace working business logic with demo state.

## Baseline and preservation before authorized edits
- Read current worktree and document actual revision/local modifications. Protect untracked files and private configuration.
- Establish a timestamped local backup/recovery approach and verify restorability when authorized; do not export private data or credentials.
- Record existing routes, role boundaries, API contracts, price snapshots, historical record counts/totals in the authorized nonproduction environment.
- Run only appropriate baseline checks in that authorized environment; record failures already present separately from new regressions.
- Preserve existing users, bookings, payment/payout history, original assets, accepted terms and iOS. Historical 4% transactions are not converted to 8%.
- Audit S6's Umrah cancellation/refund state discrepancy at Q04. Do not preserve a false financial success claim as “legacy behavior”; reconcile without silently changing commercial policy.

## Scope mapping
| Work area | Design coverage | Implementation instruction |
|---|---|---|
| Public/auth/shared | H/AU/C01/C09/S | Reuse existing routes/shells and shared services; role-safe return intents |
| Umrah | U01–U09 | Preserve URLs, eligibility, payment ordering, Badal proof and two-party completion; resolve Q04 |
| Learn booking/package/finance | L01–L10/F/P08/P10–P13 | Inspect reported engines first; preserve LL04 deadlines, state axes, ledger and Stripe routing |
| Learn educational experience | C02–C08/P14–P16 | Audit genuine gaps in goals/homework/notes/materials/progress and family UI; no new auth silo |
| Requests | R01–R12/P17/P18 | Only after explicit Phase 6 authorization; fixed-price, explicit approval, seven-day intervention |
| Private staff | A01–A11 | Only authorized phase; separate portal, mandatory 2FA, least privilege, audit; migrate legacy public admin surfaces safely |

## State/API integration contract
Screen IDs are design references, not endpoint names. Retain compatible current API URLs and enums; map UX labels to actual server states. Proposed TDD endpoints are not automatically implemented contracts. Server owns prices, eligibility, slots, deadlines, fees, entitlements, permissions, accepted versions and all financial outcomes.

Preserve independent booking, delivery, payment, dispute, settlement and payout axes. Use authoritative absolute timestamps in UTC with localized display. Enforce simultaneous teacher/student overlap and last-credit protection at database/service level; never rely on disabled UI. A paid package creates credits, reservation consumes availability temporarily, redemption and refund are distinct append-only events. Existing accepted snapshots survive price edits/archival.

Stripe remains the existing integration. Require signed raw-body verification, fail-closed missing config, event deduplication, amount/currency/reference verification, idempotent atomic ledger updates, and correct handling of late/out-of-order events. Browser payment redirects cannot mark paid. Refund requested/approved/processed and withdrawal approved/paid remain separate. No ordinary balance marketed as escrow.

Google Meet uses existing OAuth/token infrastructure with encrypted credentials and validated manual fallback. No prototype controls or secrets ship. Private files need object authorization and approved storage/validation/scanning behavior. A hidden link is not access control. Parent/child safeguards cover every booking, credit, classroom, communication and file route; all real child flags remain off until separately authorized.

## Functional acceptance matrix — execute later under authorization
| Test area | Required evidence |
|---|---|
| Baseline/regression | Current Django checks, migration consistency, applicable PostgreSQL/SQLite compatibility, frontend lint/type/build; existing Umrah route and historical-record regression |
| Booking boundaries | Exactly 4h lead, clipped acceptance, exactly payment cutoff; teacher/student competing slots; adjacent half-open slots; expiry vs acceptance/payment race |
| Rescheduling/no-show | Two completed changes only; decline preserves original; late lock; 20-minute evidence and short/ambiguous review; unresolved Q06 reconciled |
| Package ledger | Last-credit race; reserve/release/redeem/refund; no negative/double use; no expiry; cent allocation; voluntary vs teacher termination with prior refunds |
| Money | 8% once, Model A actual expense, eligible Model B only after Q01, exact 24h/12h cancellation, full-refund platform expense; Q02 allocation resolved; zero unexplained reconciliation difference |
| Stripe sandbox/test | Missing/invalid signatures fail; duplicate/out-of-order events; amount/currency mismatch; failed/cancelled/late payments; actual authorized test-mode checkout/refund if credentials available; Umrah routing unchanged |
| Earnings/withdrawals | 72h Learn anchor, 3-day Requests anchor, dispute freeze including funds reserved for withdrawal, simultaneous requests, $25 threshold, approve≠paid, failed payout compensation |
| Requests | Current quote snapshot, acceptance/payment expiry, no work before paid, revision versions, no milestone payments, explicit completion, day-7 intervention never auto-release |
| Authorization | Cross-customer/provider/division object IDs denied; unpublished/child records private; staff scope and 2FA enforced; no public staff signup or inherited public admin privilege |
| Learning/family | Goal/homework/submission/revision/note visibility; protected resources; parent ownership, siblings isolation, separately screened teacher, child activation disabled after isolated tests |
| Integrations | Actual meeting provisioning/fallback/revoked token behavior; notification queued/delivered/failed and dedupe; durable expiration/settlement jobs; access-controlled file retrieval |
| Browser/accessibility | Every authorized journey at EN/AR mobile/desktop plus tablet, keyboard/screen reader/contrast checks, reduced motion, empty/error states and deep links |

The old 91/91 test report and four-page browser QA are historical evidence only. Rerun appropriate tests against the actual implementation change; report what ran, what failed and what remains blocked. Mocked tests and prototype walkthroughs must be labelled distinctly from real authorized integration tests. Unavailable credentials block the external test, not independent local completion.

## Deliverable and rollback expectations
For each authorized batch provide changed files, route/API mappings, schema/data impact, migrations if any, tests actually run and results, screenshots against approved frames, deviations, outstanding gates and rollback steps. Prefer additive compatible changes, non-destructive migrations and compensating financial entries. Never erase financial history to make tests pass. Verify recovery before risky migrations; no production migration or deployment is implied.

## Final release gates (separate from design and phase completion)
- Original requirements reconciled, owner-approved prototype implemented and connected journeys verified.
- Policy gates Q01–Q12 explicitly resolved or affected features disabled with documented scope exclusion.
- Functional/security/financial tests and historical-preservation evidence complete.
- Actual external integration/compliance/safeguarding readiness documented; no invented legal assurance.
- Owner explicitly authorizes the named deployment environment and release; payout execution and child activation require their own applicable approvals.

No release gate is satisfied merely by receiving this document.
