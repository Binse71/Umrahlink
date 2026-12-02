# Page-by-page blueprints
Each family below extends the exact inventory; all variants and controls in 03/06 remain mandatory. Layout decisions are proposals for visual approval.

## H01 — Homepage
Hero → three photographic division entries → how it works → truthful trust/support → footer.
- **Access:** Public
- **Purpose/content and inputs:** Original logo; approved headline; three divisions; truthful trust/support/footer
- **Controls and destinations:** Umrah → U01; Learn → L01; Requests → R01; About → H02; Help → H03; Sign in → AU01; Become a provider → H04
- **Rules/gates:** BR01/BR10
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## H02 — About
Public shell; editorial title, content sections in reading order, clear next action and footer.
- **Access:** Public
- **Purpose/content and inputs:** Product purpose; three divisions; approved claims only
- **Controls and destinations:** Browse → H01; Help → H03
- **Rules/gates:** BR01/BR10
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## H03 — Help and guides
Public shell; editorial title, content sections in reading order, clear next action and footer.
- **Access:** Public
- **Purpose/content and inputs:** Search/topic list; pilgrimage guides; contact routes; no invented response time
- **Controls and destinations:** Read guide → H05; Contact → S03; Sign in → AU01
- **Rules/gates:** Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## H04 — Provider recruitment
Public shell; editorial title, content sections in reading order, clear next action and footer.
- **Access:** Public
- **Purpose/content and inputs:** Approved recruitment headline; division differences; 8% provider commission; application stages
- **Controls and destinations:** Apply → AU03; Existing provider sign in → AU01
- **Rules/gates:** BR04/BR07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## H05 — Guide or legal content
Public shell; editorial title, content sections in reading order, clear next action and footer.
- **Access:** Public
- **Purpose/content and inputs:** Approved topic or terms/privacy/refund content; version/effective date; draft pending policy if unavailable
- **Controls and destinations:** Back → H03; Support → S03
- **Rules/gates:** Q04/Q05/Q09/Q12; no invented legal text
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## AU01 — Sign in
Centered narrow authentication panel; original logo, labeled fields, inline validation, primary submit, recovery/back and legal footer.
- **Access:** Public
- **Purpose/content and inputs:** Email/password; safe validation; return intent; no staff option
- **Controls and destinations:** Submit → AU06; Register → AU02; Forgot password → AU04
- **Rules/gates:** BR02; AU06 bypass only when not required
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## AU02 — Customer registration
Centered narrow authentication panel; original logo, labeled fields, inline validation, primary submit, recovery/back and legal footer.
- **Access:** Public
- **Purpose/content and inputs:** Minimum existing account fields; email/password; consent to approved terms; return intent
- **Controls and destinations:** Create → AU07; Sign in → AU01
- **Rules/gates:** BR02/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## AU03 — Provider registration
Centered narrow authentication panel; original logo, labeled fields, inline validation, primary submit, recovery/back and legal footer.
- **Access:** Public
- **Purpose/content and inputs:** Existing provider identity fields; email/password; terms; no child/staff role
- **Controls and destinations:** Create → P02; Sign in → AU01
- **Rules/gates:** BR02/BR04
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## AU04 — Password recovery request
Centered narrow authentication panel; original logo, labeled fields, inline validation, primary submit, recovery/back and legal footer.
- **Access:** Public
- **Purpose/content and inputs:** Email; neutral submission acknowledgement; delivery failure
- **Controls and destinations:** Submit → AU04; Back → AU01
- **Rules/gates:** Q12; never disclose account existence
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## AU05 — Password reset
Centered narrow authentication panel; original logo, labeled fields, inline validation, primary submit, recovery/back and legal footer.
- **Access:** Token holder
- **Purpose/content and inputs:** Token validity; new password/confirmation; validation; expired link
- **Controls and destinations:** Save → AU01; Request link → AU04
- **Rules/gates:** Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## AU06 — Two-factor setup or challenge
Centered narrow authentication panel; original logo, labeled fields, inline validation, primary submit, recovery/back and legal footer.
- **Access:** Authenticated or sign-in challenge
- **Purpose/content and inputs:** Setup/challenge variants; verification code; recovery/support; mandatory teacher/staff indicators
- **Controls and destinations:** Verify → C01; Provider return → P01; Setup done → P03; Help → S03
- **Rules/gates:** LL02/BR03; role-specific return; no staff public redirect
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## AU07 — Customer preferences
Centered narrow authentication panel; original logo, labeled fields, inline validation, primary submit, recovery/back and legal footer.
- **Access:** Customer
- **Purpose/content and inputs:** Name/preferences; language; timezone; minimal onboarding
- **Controls and destinations:** Save → C01; Continue saved intent → L04
- **Rules/gates:** BR02; intent may target U04/R06 instead
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U01 — Umrah landing
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Public
- **Purpose/content and inputs:** Badal/Ziyarah Guide/Assistant; authentic pilgrimage imagery; existing eligibility
- **Controls and destinations:** Find provider → U02; Help → H03
- **Rules/gates:** UM01
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U02 — Umrah marketplace
Three category photo tiles → compact search and filters → result count/sort → service grid.
- **Access:** Public
- **Purpose/content and inputs:** Service type; language; existing date/location filters; provider prices; result states
- **Controls and destinations:** Open provider → U03; Clear filters → U02
- **Rules/gates:** UM01/BR06
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U03 — Umrah provider and service detail
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Public
- **Purpose/content and inputs:** Existing profile/service variants; scope; price/currency; availability; genuine reviews
- **Controls and destinations:** Request → U04; View reviews → S06; Back → U02
- **Rules/gates:** UM01/BR05
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U04 — Umrah booking form
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Customer
- **Purpose/content and inputs:** Service/provider/slot; requested language; travel date; Ziyarah place; Badal reason/beneficiary/payer/relationship; notes
- **Controls and destinations:** Submit → U05; Edit service → U03; Sign in → AU01
- **Rules/gates:** UM03; preserve existing validation
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U05 — Umrah booking detail and acceptance
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Reference; independent booking/payment status; 24h acceptance deadline from server; immutable terms
- **Controls and destinations:** Pay → F01; Track → U06; Cancel → U09; Message → S02; Help → S03
- **Rules/gates:** UM02/Q04; message only paid eligible
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U06 — Umrah fulfillment tracker
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Service timeline; provider updates; schedule; evidence readiness; payment separate
- **Controls and destinations:** Evidence → U07; Confirm → U08; Message → S02; Report → S04
- **Rules/gates:** UM04/Q04
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U07 — Badal evidence workspace
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Four video stages Miqat/Tawaf/Sa'ii/Cutting Hair; upload only provider; protected playback; timestamps
- **Controls and destinations:** Upload or retry → U07; Continue → U08; Back → U06
- **Rules/gates:** UM04; all required stages gate confirmation
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U08 — Umrah completion confirmation
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Evidence completeness; provider/customer confirmation independently; pending other party
- **Controls and destinations:** Confirm → U08; Completed detail → U05; Review → S06; Dispute → S04
- **Rules/gates:** UM04; no unilateral completion
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## U09 — Umrah cancellation dialog
Public discovery or authenticated booking shell; service identity and status first, main details left, contextual action summary right; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Booking state; reason; preserved policy; refund status uncertainty clearly separated
- **Controls and destinations:** Confirm cancellation → F04; Keep booking → U05; Help → S03
- **Rules/gates:** Q04; no Learn tiers
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L01 — Learn landing and categories
Hero/search pill → six category photos → discover banner → how it works → family → recruitment → FAQ.
- **Access:** Public
- **Purpose/content and inputs:** Knowledge without borders; six subjects; truthful availability; teacher recruitment
- **Controls and destinations:** Teachers → L02; Teach → H04; Subject → L02
- **Rules/gates:** LL01
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L02 — Teacher discovery
Search → subject chips → uniform filters → count/sort → horizontal teacher rows. No permanent sidebar.
- **Access:** Public
- **Purpose/content and inputs:** Horizontal cards; subject/price/gender/language/country/availability/rating filters; no fabricated ratings
- **Controls and destinations:** Teacher → L03; Clear → L02; Mobile filters → L02
- **Rules/gates:** LL01/BR10
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L03 — Teacher profile
Identity and biography → qualifications/languages → offers/packages → calendar → reviews; sticky booking summary.
- **Access:** Public
- **Purpose/content and inputs:** Bio; approved qualifications; languages; subjects; genuine reviews; offers/durations; trials/packages; timezone
- **Controls and destinations:** Select lesson → L04; Package → L09; Reviews → S06
- **Rules/gates:** LL02/LL03/LL05
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L04 — Lesson selection and request
Learn shell; teacher/lesson identity first, main content and schedule or status, contextual action panel; mobile stack.
- **Access:** Customer/parent demo
- **Purpose/content and inputs:** Offer/duration; slot; explicit timezone; learner; price or credit; trial eligibility; 4h lead time
- **Controls and destinations:** Request → L05; Sign in → AU01; Change teacher → L03; Package → L10
- **Rules/gates:** LL04/LL05/LL11/Q09
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L05 — Lesson booking detail
Learn shell; teacher/lesson identity first, main content and schedule or status, contextual action panel; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Requested/accepted/payment/confirmed/expired/rejected variants; deadlines; learner; slot; distinct axes
- **Controls and destinations:** Pay → F01; Classroom → L06; Reschedule or cancel → L08; Message → S02; Package → L10; Completion → L07
- **Rules/gates:** LL04/LL20/Q06
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L06 — Classroom
Learn shell; teacher/lesson identity first, main content and schedule or status, contextual action panel; mobile stack.
- **Access:** Eligible participants/parent demo
- **Purpose/content and inputs:** Meet readiness/link; date/time/timezone; check-in; materials; participant context; no-recording statement
- **Controls and destinations:** Join demo meeting → X02; Check in → L06; Materials → C06; Report → L07; Completion → L07
- **Rules/gates:** LL13/Q09/Q10
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L07 — Lesson completion or problem report
Learn shell; teacher/lesson identity first, main content and schedule or status, contextual action panel; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Teacher confirmation; no-show/technical issue reason; timestamp evidence; dispute deadline; hold separate
- **Controls and destinations:** Confirm completion → L05; Submit concern → S04; Review → S06; Earnings → P11
- **Rules/gates:** LL08/LL14/Q06
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L08 — Lesson cancel or reschedule dialog
Learn shell; teacher/lesson identity first, main content and schedule or status, contextual action panel; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Cancellation preview tier; reason; replacement slot; count of completed reschedules; original policy lock
- **Controls and destinations:** Confirm cancel → F04; Request new time → L05; Keep → L05
- **Rules/gates:** LL06/LL07/LL09/Q02/Q06
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L09 — Lesson package detail
Learn shell; teacher/lesson identity first, main content and schedule or status, contextual action panel; mobile stack.
- **Access:** Customer
- **Purpose/content and inputs:** Teacher; lesson count; original unit/package prices; discount; no fixed expiration; refund summary
- **Controls and destinations:** Buy → F01; Back → L03
- **Rules/gates:** LL10/LL12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## L10 — Owned package ledger
Learn shell; teacher/lesson identity first, main content and schedule or status, contextual action panel; mobile stack.
- **Access:** Owning customer
- **Purpose/content and inputs:** Purchased/available/reserved/redeemed/refunded; history; original terms; no expiration
- **Controls and destinations:** Book with credit → L04; Refund preview → F04; Teacher → L03
- **Rules/gates:** LL10/LL11/LL12/Q02
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R01 — Requests landing and categories
Hero/search → four category photos → services → professionals → how it works → recruitment → FAQ.
- **Access:** Public
- **Purpose/content and inputs:** Approved headline; four categories; remote worldwide/eligible Saudi on-site; no hourly
- **Controls and destinations:** Services → R02; Providers → R02; Offer services → H04
- **Rules/gates:** LR01/LR02/LR05
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R02 — Services and provider discovery
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Public
- **Purpose/content and inputs:** Grid/directory tabs; category/price/rating/language/country/delivery/provider-type filters
- **Controls and destinations:** Service → R04; Professional → R03; Clear → R02
- **Rules/gates:** LR01/LR03
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R03 — Professional profile
Identity → biography/skills → image portfolio → services/packages → reviews; quote action panel.
- **Access:** Public
- **Purpose/content and inputs:** Individual/business; biography/experience; image-only portfolio; actual verification; services/reviews
- **Controls and destinations:** Service → R04; Request quote → R05; Reviews → S06
- **Rules/gates:** LR03
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R04 — Service and fixed-price packages
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Public
- **Purpose/content and inputs:** Scope/deliverables; unlimited provider package list; price; revisions; delivery; cancellation terms
- **Controls and destinations:** Select → R06; Custom quote → R05; Provider → R03
- **Rules/gates:** LR04/LR05/LR09/Q05
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R05 — Structured quotation and offer
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Customer/assigned provider
- **Purpose/content and inputs:** Request scope/attachments/deadline; versioned offer scope/price/deliverables/revisions/deadline/expiry; no chat
- **Controls and destinations:** Submit request → R05; Accept current offer → R06; Provider quote inbox → P17; Help → S03
- **Rules/gates:** LR06/Q07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R06 — Order review and submission
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Customer
- **Purpose/content and inputs:** Accepted package/quote snapshot; total service price; scope/revisions/deadline/terms; no hourly
- **Controls and destinations:** Submit → R07; Edit → R04; Sign in → AU01
- **Rules/gates:** LR05/LR07/Q05/Q07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R07 — Order acceptance and payment status
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Requested/accepted/rejected/expired; server deadlines; payment axis; terms snapshot
- **Controls and destinations:** Pay → F01; Workspace → R08; Cancel → F04; Help → S03
- **Rules/gates:** LR07/Q05/Q07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R08 — Project workspace
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Paid participants
- **Purpose/content and inputs:** Scope; progress-only milestones; protected files; deadline; revisions; timeline; participants
- **Controls and destinations:** Message → S02; Deliver or review → R09; Meet → R10; Report → S04; Order → R07
- **Rules/gates:** LR08/LR09
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R09 — Delivery and revisions
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Participants
- **Purpose/content and inputs:** Versioned deliverables/files/links; delivery mode; included revision allowance; comments/history
- **Controls and destinations:** Provider submit → R09; Customer approve → R11; Request revision → R08; Report → S04; Intervention → R12
- **Rules/gates:** LR09/LR10/LR11/Q05/Q07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R10 — Project meeting
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Paid participants
- **Purpose/content and inputs:** Automatic/manual Meet status; validated link; meeting purpose/time; error fallback
- **Controls and destinations:** Join demo → X02; Back → R08; Help → S03
- **Rules/gates:** LR08/Q10
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R11 — Explicit project approval
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Owning customer
- **Purpose/content and inputs:** Delivered scope; irreversible consequence explanation; settlement remains pending
- **Controls and destinations:** Confirm approval → R07; Return → R09; Review → S06
- **Rules/gates:** LR10/LR12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## R12 — Stalled approval intervention request
Requests shell; service or project identity, scope and status first, main content, action/price panel; mobile stack.
- **Access:** Assigned provider
- **Purpose/content and inputs:** Delivery date; 7-day eligibility; evidence/scope/revisions; no auto-release
- **Controls and destinations:** Submit → S04; Back → R09
- **Rules/gates:** LR11/Q07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C01 — Customer overview
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Customer
- **Purpose/content and inputs:** Next action; unified bookings/orders; Learn summary; outstanding payment; messages; empty states
- **Controls and destinations:** Orders → C09; Learning → C02; Messages → S01; Payments → F05; Settings → S08; Alerts → S07
- **Rules/gates:** BR02
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C02 — Learning overview
Upcoming lesson → goals → homework due → recent feedback → progress → materials.
- **Access:** Customer/parent demo
- **Purpose/content and inputs:** Next lesson; pending requests/payment; teachers; credits; homework/goals; feedback
- **Controls and destinations:** Lessons → C03; Goals → C04; Homework → C05; Materials → C06; Progress → C07; Family → C08; Packages → L10
- **Rules/gates:** LL18
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C03 — My lessons and teachers
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Customer/parent demo
- **Purpose/content and inputs:** Upcoming/pending/completed/cancelled tabs; genuine teacher relationships; relevant learner context
- **Controls and destinations:** Lesson → L05; Teacher → L03; Book → L04; Package → L10
- **Rules/gates:** LL18/BR11
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C04 — Learning goals
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Authorized learner relationship
- **Purpose/content and inputs:** Title/subject/teacher/target date/status/recorded progress/feedback; archived variant
- **Controls and destinations:** Open goal → C04; Lesson → L05; Homework → C05
- **Rules/gates:** LL18; student cannot invent teacher records
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C05 — Homework and submission
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Authorized learner relationship
- **Purpose/content and inputs:** List/detail; instructions; due date; attachments; written/file response; submission history; revision feedback
- **Controls and destinations:** Submit or revise → C05; Materials → C06; Message → S02
- **Rules/gates:** LL18/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C06 — Lesson notes and protected materials
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Authorized relationship
- **Purpose/content and inputs:** Shared notes/feedback; worksheet/document/image/text/link; access expiry/download; no teacher-private notes
- **Controls and destinations:** Open demo file → X03; Lesson → L05; Support → S03
- **Rules/gates:** LL18/BR11/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C07 — Learning progress
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Authorized relationship
- **Purpose/content and inputs:** Recorded goals/homework/lessons/feedback; method explanation; no fabricated scores
- **Controls and destinations:** Goal → C04; Homework → C05; Lesson → C03; Switch learner → C08
- **Rules/gates:** LL18/LL16
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C08 — Private family management
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Parent demo only
- **Purpose/content and inputs:** Minimal learner profile/preferences; consent record; teacher access; parent permissions; neutral avatar
- **Controls and destinations:** Save → C08; View progress → C07; Book → L04; Report → S05
- **Rules/gates:** LL16/LL17/Q09
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## C09 — Unified bookings and orders
Customer sidebar; page title, action-required summary, primary records, detail or empty state.
- **Access:** Customer
- **Purpose/content and inputs:** Division/status/search filters; dates; independent statuses; no cross-division formula copying
- **Controls and destinations:** Umrah → U05; Lesson → L05; Project → R07; Payments → F05
- **Rules/gates:** BR01/BR05
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P01 — Provider overview and division switcher
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Provider
- **Purpose/content and inputs:** Approved memberships; applications; actionable requests; bookings; earnings; no fabricated metrics
- **Controls and destinations:** Memberships → P02; Profile → P05; Offers → P06; Bookings → P07; Availability → P08; Earnings → P11; Learn → P14; Quotes → P17
- **Rules/gates:** BR04
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P02 — Division membership applications
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Provider
- **Purpose/content and inputs:** Umrah/Learn/Requests eligibility and application state separately
- **Controls and destinations:** Apply → P03; Status → P04; Dashboard → P01
- **Rules/gates:** BR04
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P03 — Provider onboarding wizard
Five-step wizard with division-specific fields, progress, back, draft where supported, review and submit.
- **Access:** Applicant
- **Purpose/content and inputs:** Division-specific biography/subjects/languages or business details; identity/qualification private uploads; terms; teacher 2FA
- **Controls and destinations:** Next or save → P03; 2FA → AU06; Review → P04; Cancel → P02
- **Rules/gates:** BR04/LL02/LR03/Q09/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P04 — Application review and status
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Applicant
- **Purpose/content and inputs:** Submission checklist; draft/pending/review/more-info/approved/rejected/suspended; safe reasons
- **Controls and destinations:** Submit → P04; Supply information → P03; Approved dashboard → P01; Appeal → S03
- **Rules/gates:** BR04
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P05 — Provider profile editor
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Approved provider
- **Purpose/content and inputs:** Division public profile; languages/experience; photo guidance; teacher qualifications; Requests image portfolio
- **Controls and destinations:** Save → P05; Preview teacher → L03; Preview professional → R03; Preview Umrah → U03
- **Rules/gates:** BR10/LR03/LL02
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P06 — Offer and package management
Offer list → create/edit form → preview → publish/archive; lesson and package forms separate; snapshot existing orders.
- **Access:** Approved division provider
- **Purpose/content and inputs:** Create/edit/publish/unpublish/archive; price/duration/scope; trials; packages with no Learn expiry; Requests revisions/deadlines
- **Controls and destinations:** Edit → P06; Preview → L03; Requests preview → R04; Umrah preview → U03
- **Rules/gates:** BR06/LL03/LL10/LR04; no historical overwrite
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P07 — Provider bookings and order actions
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Assigned provider
- **Purpose/content and inputs:** List/detail; accept/reject; authoritative deadline; client/learner minimum data; status timeline
- **Controls and destinations:** Accept or reject → P07; Umrah → U05; Lesson → L05; Project → R07; Message → S02
- **Rules/gates:** UM02/LL04/LR07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P08 — Availability calendar
Week grid with timezone, multiple intervals, date exceptions and holidays; conflict feedback.
- **Access:** Provider
- **Purpose/content and inputs:** Timezone; weekly multiple intervals; blocked dates/holidays; held/confirmed bookings; DST ambiguity
- **Controls and destinations:** Save → P08; Booking → P07; Calendar connection → P10
- **Rules/gates:** LL04; do not invalidate existing bookings
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P09 — Provider reviews
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Provider
- **Purpose/content and inputs:** Verified ratings/comments; unrated state; moderation status; report action only
- **Controls and destinations:** Report → S03; View public → L03
- **Rules/gates:** LL19/LR13; no direct delete negative review
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P10 — Google Calendar connection and fallback
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Teacher / eligible professional
- **Purpose/content and inputs:** Disconnected/connected/expired/revoked/error; minimal scopes explanation; manual Meet field validation
- **Controls and destinations:** Connect demo → X02; Save manual link → P10; Lesson → L06; Project → R10
- **Rules/gates:** LL13/Q10; no real OAuth in prototype
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P11 — Earnings and ledger
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Provider
- **Purpose/content and inputs:** Gross/commission/actual expense; pending/available/reserved/frozen/refunded/paid; currency; transaction detail
- **Controls and destinations:** Withdraw → P12; Transaction → F05; Support → S03
- **Rules/gates:** BR07/LL15/LR12/Q03
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P12 — Withdrawal request and status
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Provider
- **Purpose/content and inputs:** Eligible balance; ≥$25 Learn/Requests; amount; verified method status; manual review; reserved/processing/paid/failed
- **Controls and destinations:** Preview → P12; Submit → P12; History → P13; Help → S03
- **Rules/gates:** LL15/LR12/Q03; no live payout
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P13 — Withdrawal history and detail
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Provider
- **Purpose/content and inputs:** Reference; amount/currency; requested/approved/processing/confirmed/failed; redacted proof
- **Controls and destinations:** New request → P12; Earnings → P11; Support → S03
- **Rules/gates:** Q03; approval is not paid
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P14 — Teacher overview
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Approved teacher with 2FA
- **Purpose/content and inputs:** Next lessons; requests; students; homework review; goals; balances; notifications
- **Controls and destinations:** Students → P15; Learning → P16; Bookings → P07; Availability → P08; Offers → P06; Calendar → P10
- **Rules/gates:** LL02/LL18
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P15 — Teacher student workspace
Student list → selected learner summary → lessons → goals/homework → notes/materials.
- **Access:** Assigned teacher
- **Purpose/content and inputs:** Authorized relationship list/detail; learner context; lesson history; goals/homework/materials/progress
- **Controls and destinations:** Manage learning → P16; Lesson → L05; Message → S02; Safeguarding → S05
- **Rules/gates:** LL16/LL18; no unrelated learner access
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P16 — Teacher learning management
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Assigned teacher
- **Purpose/content and inputs:** Goal create/edit/archive; homework assign/review/revise/complete; private/shared notes; protected materials
- **Controls and destinations:** Save → P16; Review submission → P16; Student → P15; Shared preview → C06
- **Rules/gates:** LL18/Q12; visibility explicit
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P17 — Professional quote inbox
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Assigned approved professional
- **Purpose/content and inputs:** Structured requests; versioned fixed-price offers; scope/price/revisions/deadline/expiry; status
- **Controls and destinations:** Respond → R05; Project → P18; Help → S03
- **Rules/gates:** LR06/Q07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## P18 — Professional project overview
Provider sidebar with division switch; page title, action queue, searchable records and edit/detail panel.
- **Access:** Assigned professional
- **Purpose/content and inputs:** Active projects; deadlines; delivery/revisions; 7-day intervention eligibility
- **Controls and destinations:** Workspace → R08; Delivery → R09; Intervention → R12; Earnings → P11
- **Rules/gates:** LR10/LR11
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## F01 — Checkout review
Financial review shell; record reference, itemized amounts, status and next action; never equate browser return with payment.
- **Access:** Owning customer
- **Purpose/content and inputs:** Division/record; snapshotted service price; eligible disclosed fee; currency/total; deadlines; terms
- **Controls and destinations:** Continue → F02; Back → X01; Help → S03
- **Rules/gates:** BR07/LL04/LR07/Q01/Q04/Q07
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## F02 — Hosted payment simulation boundary
Financial review shell; record reference, itemized amounts, status and next action; never equate browser return with payment.
- **Access:** Owning customer demo
- **Purpose/content and inputs:** Explicit simulated existing Stripe handoff; amount/currency; no real card fields
- **Controls and destinations:** Simulate return → F03; Simulate failure → F03; Cancel → F03
- **Rules/gates:** BR09; no real payment
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## F03 — Payment verification and outcome
Financial review shell; record reference, itemized amounts, status and next action; never equate browser return with payment.
- **Access:** Owning customer
- **Purpose/content and inputs:** Checking/pending/paid/failed/cancelled/expired/mismatch; safe reference; no redirect-based paid status
- **Controls and destinations:** Learn → L05; Umrah → U05; Requests → R07; Package → L10; Retry → F01; Support → S03
- **Rules/gates:** BR11; return target from record
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## F04 — Refund preview and tracking
Financial review shell; record reference, itemized amounts, status and next action; never equate browser return with payment.
- **Access:** Authorized participant
- **Purpose/content and inputs:** Reason; original payment; service refund; fees known/unknown; credit effect; pending/partial/full/failed
- **Controls and destinations:** Confirm request → F04; Receipt → F05; Booking → X01; Support → S03
- **Rules/gates:** LL06/LL12/Q02/Q04/Q05
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## F05 — Payments, transaction detail and receipt
Financial review shell; record reference, itemized amounts, status and next action; never equate browser return with payment.
- **Access:** Owner / authorized provider summary
- **Purpose/content and inputs:** Immutable service/fee/total/currency/date/reference; verified receipt only; refunds; historical terms
- **Controls and destinations:** Record → X01; Support → S03; Back → C01
- **Rules/gates:** BR05/BR08; no sensitive card data
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S01 — Conversation inbox
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Eligible account
- **Purpose/content and inputs:** Order context; participants; unread; timestamps; no unrelated conversations
- **Controls and destinations:** Open → S02; Orders → C09
- **Rules/gates:** LL20/LR08/BR11
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S02 — Conversation thread
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Eligible participants
- **Purpose/content and inputs:** History; draft; protected attachment; send status; report/block confirmation; parent visibility
- **Controls and destinations:** Send → S02; Attachment → X03; Report → S03; Safeguarding → S05; Context → X01
- **Rules/gates:** BR11/LL16/LL20/LR08
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S03 — Support ticket creation and tracking
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Public entry / authenticated ticket owner
- **Purpose/content and inputs:** Category; related record; message/evidence; status/history; safe contact route
- **Controls and destinations:** Submit → S03; Open ticket → S03; Context → X01
- **Rules/gates:** Q12; no guaranteed SLA
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S04 — Dispute and intervention case
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Authorized participants
- **Purpose/content and inputs:** Reason; evidence; deadline; funds affected; submitted/review/resolved; decision history
- **Controls and destinations:** Submit → S04; Add evidence → S04; Context → X01; Support → S03
- **Rules/gates:** LL14/LR11/Q04/Q05/Q06
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S05 — Safeguarding report
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Parent/authorized participant
- **Purpose/content and inputs:** Concern category; minimal private details/evidence; restricted visibility explanation; status
- **Controls and destinations:** Submit → S05; Support → S03; Back → X01
- **Rules/gates:** LL16/Q09; not a general finance ticket
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S06 — Verified review form or public reviews
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Public read / eligible customer write
- **Purpose/content and inputs:** Genuine review list; stars/text; eligible record; duplicate state; report
- **Controls and destinations:** Submit → S06; Report → S03; Context → X01
- **Rules/gates:** LL19/LR13/BR10
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S07 — Notifications
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Account owner
- **Purpose/content and inputs:** Read/unread; event/context/time; delivery status where supported; preferences
- **Controls and destinations:** Open context → X01; Mark read → S07; Preferences → S08
- **Rules/gates:** BR11/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## S08 — Account and security settings
Shared authenticated shell; list/detail or focused form, record context, status, safe return.
- **Access:** Account owner
- **Purpose/content and inputs:** Profile/language/timezone; notification preferences; password; 2FA; sessions; privacy request
- **Controls and destinations:** Save → S08; 2FA → AU06; Revoke session → S08; Privacy/support → S03; Sign out → H01
- **Rules/gates:** BR02/LL02/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A01 — Private staff sign-in and 2FA
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Staff only
- **Purpose/content and inputs:** Separate portal; credentials; mandatory challenge/recovery; no public signup
- **Controls and destinations:** Verify → A02; Failed or denied → X04
- **Rules/gates:** BR03
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A02 — Staff operations queues
Queue summary → actionable prioritized records → filtered detail; no fabricated analytics.
- **Access:** Role-scoped staff
- **Purpose/content and inputs:** Assigned verification/moderation/dispute/finance/support alerts; counts from real data only
- **Controls and destinations:** Verification → A03; Moderation → A04; Finance → A05; Cases → A06; Withdrawals → A07; Support → A08; Accounts → A09; Safeguarding → A10; Audit → A11
- **Rules/gates:** BR03/BR11
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A03 — Verification review
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized reviewer
- **Purpose/content and inputs:** Division membership; private evidence; teacher child approval separate; requests/history
- **Controls and destinations:** Approve or reject → A03; Request information → A03; Suspend → A09; Audit → A11
- **Rules/gates:** BR04/LL02/LL16
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A04 — Listing, imagery and review moderation
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized moderator
- **Purpose/content and inputs:** Reported content; context; photo policy; reason/decision history
- **Controls and destinations:** Resolve → A04; Account → A09; Audit → A11
- **Rules/gates:** BR10/LL19; no religious facial inference
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A05 — Finance and reconciliation
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized finance staff
- **Purpose/content and inputs:** Transactions; redacted event history; amount/currency mismatch; ledger buckets; refunds; no arbitrary mark paid
- **Controls and destinations:** Review case → A06; Refund review → A05; Withdrawals → A07; Audit → A11
- **Rules/gates:** BR07/BR11/Q01/Q02/Q04
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A06 — Dispute and stalled approval resolution
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized dispute staff
- **Purpose/content and inputs:** Scope; evidence; delivery versions; revisions; messages; freeze status; reasoned decision preview
- **Controls and destinations:** Request evidence → A06; Freeze → A06; Resolve → A06; Audit → A11
- **Rules/gates:** LR11/LL14/Q05/Q06; no auto completion
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A07 — Withdrawal review and payout status
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized finance staff with 2FA
- **Purpose/content and inputs:** Available/reserved/frozen checks; ≥$25; method gate; approve/reject/reason; separate payout confirmation
- **Controls and destinations:** Approve or reject → A07; Reconciliation → A05; Audit → A11
- **Rules/gates:** Q03; no live execution in prototype
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A08 — Support operations
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized support staff
- **Purpose/content and inputs:** Ticket list/detail; account/record context; permitted evidence; replies/status
- **Controls and destinations:** Reply → A08; Escalate → A06; Audit → A11
- **Rules/gates:** Q12; no unrestricted child evidence
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A09 — Accounts and membership restrictions
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized staff
- **Purpose/content and inputs:** Customer/provider identity; per-division states; suspension impact; session controls; reason/audit
- **Controls and destinations:** Apply restriction → A09; Verify → A03; Audit → A11
- **Rules/gates:** BR04/BR11; preserve existing obligations
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A10 — Restricted safeguarding operations
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Specifically authorized safeguarding staff
- **Purpose/content and inputs:** Private concerns; access history; screening/consent readiness; least-privilege evidence
- **Controls and destinations:** Record action → A10; Audit → A11
- **Rules/gates:** Q09; no general staff access
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## A11 — Audit history
Private staff shell; queue filters, record list, restricted detail, evidence and reasoned decision panel.
- **Access:** Authorized staff
- **Purpose/content and inputs:** Actor/action/target/time/redacted change; filters; immutable detail
- **Controls and destinations:** Open authorized record → X01; Back → A02
- **Rules/gates:** BR11; no edit/delete audit controls
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## X01 — Context return resolver
Focused boundary or recovery panel; explicit simulation/denial reason and safe return.
- **Access:** Current authorized user
- **Purpose/content and inputs:** Return to originating order/profile/record; no standalone fake page
- **Controls and destinations:** Customer overview → C01; Provider overview → P01; Help → S03
- **Rules/gates:** Branch destination resolved by context in 06
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## X02 — External meeting or OAuth demo boundary
Focused boundary or recovery panel; explicit simulation/denial reason and safe return.
- **Access:** Eligible demo user
- **Purpose/content and inputs:** Clearly simulated external service; no real meeting/consent; success/error fixtures
- **Controls and destinations:** Lesson return → L06; Calendar return → P10; Project return → R10
- **Rules/gates:** Q10
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## X03 — Protected file preview boundary
Focused boundary or recovery panel; explicit simulation/denial reason and safe return.
- **Access:** Authorized demo user
- **Purpose/content and inputs:** Synthetic document/image/video; expired/denied/rejected/ready state
- **Controls and destinations:** Return → X01; Retry → X03; Help → S03
- **Rules/gates:** BR11/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.

## X04 — Denied, session expired, not found or offline
Focused boundary or recovery panel; explicit simulation/denial reason and safe return.
- **Access:** Any user with safe context
- **Purpose/content and inputs:** Specific safe explanation; no private details; retry/login/help; preserve non-sensitive return intent
- **Controls and destinations:** Sign in → AU01; Retry → X01; Home → H01; Help → S03
- **Rules/gates:** BR11/Q12
Render applicable state variants separately, with EN/AR desktop/mobile and tablet reflow. Connect all controls using 06; record unresolved gates.
