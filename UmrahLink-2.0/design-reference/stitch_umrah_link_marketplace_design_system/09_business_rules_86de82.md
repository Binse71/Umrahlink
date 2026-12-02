# Business rules, evidence and decision gates

Umrah Link · Design specification v1.0 · 2 December 2026

Status: prepared for owner design review; not implementation or launch approval.

## Evidence register and precedence
| Source | Material recovered | Use and confidence |
|---|---|---|
| S1 | Chat `6b0ae3db-36b4-83eb-9a4d-a719501d232b`, retrieved 2 December 2026 | Ten-document outline, design-first strategy, preservation, Phase 5.6 sections 1–42; final part truncated |
| S2 | `/Users/binse/Desktop/Projects/UMRAH--LINK/UmrahLink-2.0/PRD.md` and `Appflow.md` | Approved product and commercial direction |
| S3 | Same directory: `Design-Brief.md` | Brand, palette, logo, imagery and responsive standards |
| S4 | Same directory: `TDD.md`, `Backend-Schema.md`, `Architecture.md`, `Architecture-essentials.md`, `Implementation-Plan.md`, `Agents.md` | Preservation, permissions, state and phase constraints; proposed contracts are not proof of implementation |
| S5 | `/Users/binse/.gemini/antigravity/brain/ffd6fe10-abaa-45e5-8013-47a92eb92d2e/phase_53_architecture_revision_3.md` | Owner-approved Learn policy formulas and deadline details; explicitly supersedes Revision 2 |
| S6 | Existing `backend/bookings/models.py`, `views.py`, `serializers.py`; frontend route inventory | Selected current Umrah behavior observed read-only; not tested and not blanket policy approval |
| S7 | Phase 5 completion report pasted into S1 | Reported 91/91 backend tests, 5/5 concurrency tests, build and four-route QA; historical report only |

Latest explicit owner decisions take precedence. S5 resolves older Learn wording. S1's later Phase 5.6 design instruction specifies Inter for English; S3 specifies system fonts. Use Inter provisionally for this design package, retain IBM Plex Sans Arabic, and require owner confirmation at Q08 before final typography approval. Do not silently rewrite existing fonts in implementation.

Older Implementation-Plan unresolved package expiration/no-show bullets are superseded by S2/S5: no package expiration, specified refund formulas and 20-minute waiting rule. Older broad customer-processing-fee wording is conditional, not permission to surcharge everyone. S5 makes Model A the Learn default and Model B eligibility-gated. The later design-wide plan does not authorize Phase 6/7 implementation. Existing public admin routes are observed legacy surfaces, not approval to expose staff navigation.

## Approved global rules
| ID | Requirement | Source |
|---|---|---|
| BR01 | Exactly Umrah Services, Link Learn, Link Requests; no Explore or Shop | S1/S2 |
| BR02 | Only Customer and Provider public roles; student/parent/teacher/professional are contexts, not new accounts | S1/S2 |
| BR03 | Separate private staff portal `admin.linkumrah.com`, mandatory staff 2FA, no public staff signup or navigation link | S2/S4 |
| BR04 | Division-specific provider application/approval; approval in one division does not authorize another | S4 |
| BR05 | Preserve original logo, users, records, URLs, working features, Stripe and iOS; historical financial snapshots stay unchanged, including legacy 4% records | S2/S4 |
| BR06 | Providers choose prices/discounts with no platform floor/ceiling; processor constraints still apply; accepted terms snapshotted | S2 |
| BR07 | 8% commission deducted once from provider service revenue; 92% gross provider share before applicable expenses; never an extra customer commission | S2/S5 |
| BR08 | USD for Learn/Requests; retain historical Umrah currency and totals | S2/S4 |
| BR09 | Existing UK company/Stripe account; no replacement integration or new account | S1/S5 |
| BR10 | English/Arabic RTL; original imagery rules; no invented reviews, verification, trust metrics or guarantees | S1/S3 |
| BR11 | Public staff access prohibited; object authorization, private uploads, audit trail and signed authoritative payment events | S4 |

## Learn rules
| ID | Approved rule | Source |
|---|---|---|
| LL01 | Six subjects: Qur'an, Arabic, English, Islamic Studies, Kids Learning, Other Languages | S1/S2 |
| LL02 | Teacher identity/qualification review and manual approval; mandatory teacher 2FA | S2/S4 |
| LL03 | Teacher-defined duration, offers, prices, optional free/paid trials and packages | S1/S2 |
| LL04 | Request lead time ≥4h; acceptance deadline = min(created+24h, start−1h−30m); payment deadline = min(accepted+6h, start−1h); all evaluated in UTC | S5 |
| LL05 | One free trial per student–teacher relationship across offers, including archived/recreated offers; no card; restore on rejection, expiry or teacher cancellation | S5 |
| LL06 | Customer cancellation ≥24h: 100% service-price refund; ≥12h and <24h: 50%; <12h: 0%. Retained service revenue splits 92/8 | S5 |
| LL07 | Teacher cancellation/verified no-show: full applicable refund or credit restoration, zero teacher earnings | S5 |
| LL08 | No-show requires 20-minute wait and timestamped evidence; ≤20-minute or ambiguous cases reviewed by staff; technical failures reviewed | S2/S5 |
| LL09 | Max two completed student-initiated reschedules; ≥24h free with teacher consent; late change needs consent and original cancellation lock remains | S5 |
| LL10 | Packages never expire; no inactivity forfeiture; remain valid through price changes, archival or temporary unavailability | S5 |
| LL11 | Purchased = Available + Reserved + Redeemed + Refunded; reservation is not redemption; no refunded-credit reuse | S5 |
| LL12 | Voluntary termination: max(0, original package price − completed lessons × original standard unit price − prior authorized deductions). Teacher termination: unused purchased value at discounted allocation | S2/S5 |
| LL13 | Google Meet automatic via teacher Calendar OAuth or validated manual fallback; no platform recording; do not claim external recording prevention | S1/S2 |
| LL14 | Teacher confirms completion; 48h dispute window; 72h settlement hold anchored to max(scheduled end, valid teacher confirmation) | S2/S5 |
| LL15 | $25 USD minimum withdrawal, manual authorized staff approval; live execution disabled pending readiness | S1/S5 |
| LL16 | Parent-owned private learner profiles, parent-controlled booking/payment/communication; separate child teacher screening; no child public account or inbox | S1/S2 |
| LL17 | Child bookings remain disabled until safeguarding readiness and separate owner sign-off | S1/S5 |
| LL18 | Goals, homework/revisions, notes, protected materials, progress and student management are required, not optional extras | S1 |
| LL19 | Verified completed-lesson reviews; no duplicates; teachers cannot erase legitimate negative reviews | S1/S2 |
| LL20 | Paid confirmed relationship unlocks messaging. Free-trial communication authorization needs Q06 reconciliation; do not invent paid status for a free trial | S2/S5 |

The 48h dispute period is approved, but its exact opening timestamp needs reconciliation (Q06); show a server-provided deadline and do not derive one in design. Never merge booking, delivery, payment, dispute, settlement and payout into a single “complete” badge.

## Financial examples — synthetic design fixtures, not fee quotations
Model A Learn: service $100; customer total $100; commission $8; teacher gross $92; illustrative actual processor expense F means teacher net $92−F. F is not a fixed rate. Model B: service $100 plus verified eligible disclosed fee F; show total $100+F before commitment. Do not invent F or enable this branch without Q01.

Full refund example: $100 paid → $100 refunded; teacher earnings $0; commission $0; platform absorbs non-refundable processing expense. Model B fee refund treatment and partial-refund processing expense allocation remain Q02; do not promise their amounts.

50% cancellation example on a $100 service: refund $50, retained $50, teacher gross $46, platform $4 before applicable expenses. At exactly 24h the full-refund tier applies; at exactly 12h the 50% tier applies.

Package example: five lessons cost $80; original standard individual price $20. After two completed lessons with no prior deductions: voluntary refund $40; teacher-caused termination refund $48. For indivisible cents use deterministic per-lesson allocations, final lesson receives remainder, reconcile prior refunds/reservations and prevent double refund. These examples do not define new cancellation deductions.

## Requests rules
| ID | Approved rule | Source |
|---|---|---|
| LR01 | Four categories: Technology & Development, Graphics & Design, Writing & Translation, Digital Marketing | S2 |
| LR02 | Worldwide remote work; eligible on-site work in Saudi Arabia only, subject to Q05 | S2 |
| LR03 | Individual/business providers share profile structure; biography, experience, image-only portfolio; manual identity/business approval | S2 |
| LR04 | Verified providers publish immediately subject to moderation; provider-defined prices and unlimited package count | S2 |
| LR05 | Fixed-price only at initial launch; no hourly contracts, timesheets, recurring hourly funding or billing | S2 |
| LR06 | Structured pre-order quote: scope, deliverables, fixed price, deadline, revisions, expiry; no open prepayment chat | S2 |
| LR07 | Provider accepts order within 24h; customer pays within 24h before work; exact deadline/cutoff treatment Q07 | S2 |
| LR08 | Paid confirmed order opens participant messaging and workspace; files, progress milestones, deliverables and hybrid Meet | S2 |
| LR09 | Milestones track progress, not separate payments; revision allowance and cancellation terms disclosed by provider subject to platform policy/law | S2 |
| LR10 | Customer explicitly approves completion; NEVER automatic completion | S2 |
| LR11 | After 7 days without approval or revision request, provider may request staff intervention; no automatic release. Staff review evidence, may freeze relevant funds, and audit resolution | S2 |
| LR12 | Three-day settlement after approved completion or authorized dispute resolution; $25 minimum manual withdrawal | S2 |
| LR13 | Optional customer/professional 2FA; verified written/star reviews and support/notifications | S2 |

## Umrah preservation rules
UM01: Preserve Umrah Badal, Ziyarah Guide, Umrah Assistant and their existing eligibility. Do not import Learn cancellation percentages, trial rules, deadlines or payout minimum into Umrah.

UM02: S6 observes request → possible payment while requested → provider acceptance → fulfillment → both provider and customer completion confirmations. Acceptance deadline is 24h in current model. The two payment/acceptance orderings must remain representable pending Q04; do not force Learn's accept-then-pay sequence.

UM03: Current Badal form requires reason (sick/elderly/deceased), beneficiary name, payer name and relationship. Preserve source labels and validation; do not invent religious eligibility advice. Ziyarah includes selected place; assistant uses its existing service/slot details.

UM04: Four required Badal proof videos: Miqat, Tawaf, Sa'ii, Cutting Hair; both completion confirmations require evidence. Evidence availability and private access must be tested later, not asserted by a thumbnail.

UM05: Current cancel action sets a refunded state for a paid/held booking, but the inspected action alone does not establish gateway refund execution. UI must distinguish cancellation, requested refund, processing, and verified refund. Preserve customer records while auditing this discrepancy at Q04; never promise money returned based solely on an internal label. Internal `escrow_status` naming does not authorize public “escrow” claims.

## Gate register — none closed by this package
| Gate | Unresolved point / affected screens | Safe design behavior | Evidence needed / decision owner |
|---|---|---|---|
| Q01 | Model B legality, eligible methods, exact pricing; F01/F02/P11 | Default Learn Model A; illustrative B disabled | Qualified external verification and configured method/currency rules; owner + finance |
| Q02 | Partial-refund expense allocation, Model B fee refund and prior deduction rules; F04/L08/L10 | Display known service refund; unknown expense treatment “Requires review” | Owner-approved financial rule + ledger examples + applicable verification |
| Q03 | Payout corridors, Connect/country coverage, SAUDI_BANK/MPESA/USDT, settlement execution; P12/A07 | Request/manual review mock only; no promise a method is supported | Finance/compliance confirmation, account eligibility, tested flow, owner sign-off |
| Q04 | Exact preserved Umrah cancellation/payment/settlement and gateway refund mapping; U04–U09 | Label legacy mapping pending; no invented monetary promise | Existing contract audit, source/runtime reconciliation, owner confirmation |
| Q05 | Requests eligible on-site services, cancellation boundaries, dispute/revision policy, extra-scope handling; R06/R09/R12 | Disclose accepted terms; unsupported extra scope routes to support, no extra charge | Owner/legal approved policy and eligibility requirements |
| Q06 | Learn 48h dispute anchor; free-trial access; short-lesson no-show handling; ambiguous reschedule/deadline behavior | Server-supplied eligibility; no automatic financial outcome | S5-to-service reconciliation and explicit decisions where missing |
| Q07 | Requests payment deadline anchor, delivery clock, quote version acceptance, 7-day reset/timezone details | Show illustrative absolute deadlines; never auto-complete | Owner-confirmed timing and service transition contract |
| Q08 | English Inter vs system-font conflict; final logo/screenshot baseline and Arabic copy | Inter proposed from later S1; original logo placeholder if absent | Owner visual decision and Arabic review |
| Q09 | Child screening criteria, consent/retention, parent supervision and staff procedures; family/safeguarding | All family execution isolated demo; real child feature disabled | Safeguarding readiness, qualified review, staff procedures + separate owner activation |
| Q10 | Google OAuth verification, scope and provisioning, safe fallback; L06/P10/R10 | Mock connected/error/manual states; no connection action | Credential readiness and actual authorized integration tests |
| Q11 | Original 148-section prompt and truncated Phase 5.6 remainder | Do not claim exhaustive original-requirement closure | Recover original source and reconcile requirement by requirement |
| Q12 | Private storage/file limits, scanning, notifications/jobs, retention, account deletion/recovery, support SLA | Limits supplied by backend; no invented retention or response promises | Technical contracts and approved operational/legal policy |

Decision log template: gate ID; exact proposed decision; evidence/source; affected rule/screens; owner; date; approved/rejected/deferred; prototype revision; implementation authorization (separate). Leaving a gate blank never means approved.
