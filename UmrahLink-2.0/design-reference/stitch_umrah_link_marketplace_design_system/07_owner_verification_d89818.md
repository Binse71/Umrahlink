# Owner acceptance checklist and evidence record

Umrah Link · Design specification v1.0 · 2 December 2026

Status: prepared for owner design review; not implementation or launch approval.

## What you are approving
You are checking whether the proposed interface explains the product correctly and whether a prototype connects the intended actions. You are not certifying Stripe, Google Meet, database consistency, privacy, security, legal compliance or production readiness. Those require separate implementation evidence in 08.

All checklist entries start **Not run**. This package has not generated or exercised a Stitch prototype. Use pass/fail/blocked/not run; “looks good” is not evidence of a working backend. A gated variant can pass its visual explanation while its policy remains blocked.

## Review procedure
1. Review G00 first and record Q08 typography/assets/Arabic decisions.
2. For each batch use demo Customer, Provider and Staff scenarios. Change actor only through a labelled prototype controller.
3. Complete the relevant cases below in English desktop first, then Arabic/mobile; inspect tablet layout and keyboard flow.
4. Capture screen URLs, screenshots and exact steps for each failure. Fix the same screen IDs and repeat affected connected journeys.
5. After all cases, review the gate register. Approve the design revision separately from implementation scope. Unresolved affected paths cannot receive unconditional final approval.

## Interactive owner checklist
| Case | Area / screens | What to do | Expected result | Initial status |
|---|---|---|---|---|
| AC01 | Identity and structure: H01/H04/AU02/AU03 | Open home, navigation and signup | Exactly three divisions, two public roles; no Explore/Shop/admin link | Not run |
| AC02 | Brand and imagery: H01/L02/R03 | Compare logo with supplied original; inspect all controlled imagery | Original logo; modest imagery; no invented ratings or trust counts; Q08 decision recorded | Not run |
| AC03 | Responsive and Arabic: All | Review EN/AR at 390px and 1440px; tablet at 768px; 320px reflow and text zoom | No hidden CTA/amount/status; proper RTL and mixed-direction IDs; readable fields | Not run |
| AC04 | Keyboard and accessibility: AU01/L04/F01/S02 | Tab through, open/close dialog, trigger invalid form, use reduced motion | Visible focus, accessible errors, logical order, focus restored; contrast evidence still needed after implementation | Not run |
| AC05 | Authentication return: J01 | Start a lesson request signed out; sign in; expire session | Return to revalidated context; no private data on expired session; staff returns private entry | Not run |
| AC06 | Division approval: J02 | Apply for Learn; simulate approval; switch to Requests | Requests stays unapproved; teacher requires 2FA; rejected/more-info paths work | Not run |
| AC07 | Umrah payment order: J03 | Use pay-before-acceptance and accept-before-payment fixtures | Payment does not equal acceptance; separate refund status on rejection; no Learn policy copied | Not run |
| AC08 | Badal proof/completion: U07/U08 | Omit a proof stage; try confirmation; add all; confirm as only one party | Missing proof blocks; one confirmation waits; both complete; non-Badal omits this requirement | Not run |
| AC09 | Learn lead and acceptance: L04/L05/P07 | Try <4h and exactly 4h; show acceptance deadline clipped near start | Correct eligibility and min(created+24h,start−90m) display; expired request cannot accept | Not run |
| AC10 | Payment deadline: L05/F01 | Accept lesson near start; inspect due time; move past cutoff | min(accepted+6h,start−1h); cannot pay stale request; clear recovery to choose another time | Not run |
| AC11 | Payment failure and verification: F02/F03 | Return without payment event, fail, retry, mismatch, then verified success fixture | Checking is not paid; mismatch not confirmed; valid fixture routes to correct record | Not run |
| AC12 | Commission and fee disclosure: F01/P11 | Inspect $100 Model A fixture and disabled Model B variant | Customer $100; $8 commission; provider $92 before actual expense; no double charge or hardcoded fee | Not run |
| AC13 | Trial eligibility: L03/L04/L05 | Use free trial, try another offer by same teacher, reject first fixture | No card for free trial; relationship-wide limit; restoration only in approved cases | Not run |
| AC14 | Package balances: L09/L10 | Buy five-credit demo; reserve then redeem; reject another reservation | Invariant holds visibly; reservation is not redemption; no expiration or archival forfeiture | Not run |
| AC15 | Package refunds: L10/F04 | Use $80 five-lesson package, $20 standard unit, two completed lessons | Voluntary $40; teacher termination $48 before any separately approved deductions; no duplicate/refunded-credit reuse | Not run |
| AC16 | Cancellation tiers: L08/F04 | Use exactly 24h, exactly 12h and just under 12h fixtures | 100%, 50%, 0% service refund respectively; partial fee treatment gated; full-refund expense platform | Not run |
| AC17 | Reschedule limit: L08/P07 | Request, reject, accept twice, try third; try late consent | Rejected request does not consume completed count; third blocked; late change preserves original cancellation lock | Not run |
| AC18 | Meeting failures: L06/P10/X02 | View provisioning pending/failure/manual fallback and invalid link | No invented meeting ready; safe manual validation; external action simulated; no recording prevention claim | Not run |
| AC19 | No-show/completion/settlement: L07/P11 | Compare <20min and ≥20min evidence; confirm lesson after scheduled end | Review branch for ambiguous cases; 48h server deadline distinct from 72h hold; funds not immediately available | Not run |
| AC20 | Learning goals and homework: J07 | Assign goal/homework, submit, request revision, resubmit and complete | Versions retained; feedback visible; progress supported by records; no fabricated mastery score | Not run |
| AC21 | Notes and files privacy: C06/P16/X03 | Compare shared/private notes and expired/denied file fixtures | Private notes absent for customer; safe retry; no public private-file URL or unsafe upload success | Not run |
| AC22 | Family controls: J08 | Switch siblings, choose unscreened teacher, enter child inbox route | Isolated demo banner; parent ownership; unscreened blocked; no child inbox/public profile; activation still disabled | Not run |
| AC23 | Safeguarding isolation: S05/A10 | Submit demo concern; view as regular finance staff | Restricted access; no broad staff evidence disclosure; no claim that external checks occurred | Not run |
| AC24 | Requests scope: R01–R06 | Browse categories, packages and quote request | Four categories; fixed-price only; image portfolio; unlimited package count UI; no hourly or payment milestones | Not run |
| AC25 | Quotes and payment: R05/R07/R08 | Expire offer, revise terms, accept current offer, accept order and pay | No stale quote acceptance; immutable accepted scope; no workspace/chat/work before payment | Not run |
| AC26 | Delivery and revisions: R08/R09/R11 | Deliver v1, request revision, deliver v2, explicitly approve | Version history and allowance retained; no silent extra fee; three-day pending settlement after approval | Not run |
| AC27 | Seven-day intervention: R09/R12/A06 | Show day 6 then day 7 inactivity; submit intervention | Only intervention eligibility changes; never automatic completion/fund release; staff reason/evidence/audit | Not run |
| AC28 | Withdrawals: P11–P13/A07 | Try $24.99, $25, frozen funds, unverified method; approve then fail payout | Minimum enforced in display; gates stay; approval distinct from paid; reserved funds explained | Not run |
| AC29 | Messages and notifications: S01/S02/S07 | Open unpaid thread, unrelated thread, failed send and expired deep link | No unauthorized messages; safe retry and context; unavailable target explained | Not run |
| AC30 | Reviews and support: S03/S04/S06 | Review uncompleted order, duplicate review, report review and open dispute | Eligibility shown; duplicate blocked; teacher cannot delete negative review; ticket status without invented SLA | Not run |
| AC31 | Staff permissions: A01–A11 | Try no 2FA, wrong role, stale finance action; resolve case with reason | Denied safely; no public admin entry; no arbitrary mark-paid; immutable audit mock | Not run |
| AC32 | Historical preservation: F05/U05 | Compare legacy fixture and new 8% fixture | Historical totals/currency remain distinct; no retroactive fee recalculation | Not run |
| AC33 | Empty/error completeness: All | Open empty/loading/offline/error/denied variants for each family | Useful recovery and no fabricated record to fill blank space | Not run |
| AC34 | Connection completeness: All | Follow every control in 06 and every cancel/back path | No dead CTA; X01 resolves to actual context; cross-role simulation outside product UI | Not run |
| AC35 | Gates and evidence honesty: 09/Q01–Q12 | Read status labels and attempt gated action | No policy gate silently closed; no real transactions/child activation; prototype never called functional test | Not run |

## Evidence log — copy one row per case and locale/viewport
| Case | Prototype revision | Actual frame links | Actor / fixture | Locale / viewport | Pass/fail/blocked | Evidence and issue | Reviewer / date |
|---|---|---|---|---|---|---|---|
| AC__ | Unassigned | Not generated | Unassigned | Unassigned | Not run | — | — |

## Issue log
| Issue | Screen/state | Steps and expected behavior | Actual result | Severity | Linked rule/gate | Fix revision | Retest result |
|---|---|---|---|---|---|---|---|
| UX-001 | To record | To record | To record | To assess | To record | Pending | Not run |

Blocker: wrong financial/commercial rule, unauthorized data/action, missing core journey or unlabelled live/gated capability. Major: broken path, missing failure state, unusable mobile/RTL/form. Minor: visual inconsistency without blocked task. This severity model is a review proposal, not an existing support SLA.

## Design approval record
- Package version: 1.0; prototype revision/link: **not yet generated**
- Owner/reviewer/date: **not yet approved**
- Foundation and Q08: **pending**
- Screen/variant manifest reviewed: **pending**
- J01–J12 and AC01–AC35: **not run**
- Unresolved policy gates accepted as visible exclusions: **list explicitly; no implied acceptance**
- Approved design scope: **unassigned**
- Excluded/blocked branches: **unassigned**
- Required corrections: **unassigned**
- Authorization for a named implementation phase: **not granted by this checklist**
- Authorization for deployment, financial execution or child activation: **not granted**

## Separate functional verification checklist for later
These are future checks, not actions for Stitch: real server authorization across roles/objects; PostgreSQL overlap and last-credit races; signed Stripe test-mode events and refund reconciliation; no redirect-as-paid; immutable historical totals; file access/scanning; verified Google Meet integration; 2FA/session handling; deadline jobs and notification delivery; parent/child isolation; withdrawal concurrency; full Requests approval/intervention lifecycle. Evidence must name environment, exact test, date and actual result. Missing credentials mean blocked integration verification, not a passed simulation.
