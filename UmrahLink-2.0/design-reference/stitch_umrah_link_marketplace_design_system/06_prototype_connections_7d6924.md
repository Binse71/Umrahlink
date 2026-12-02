# Prototype controls, connections and journeys

Umrah Link · Design specification v1.0 · 2 December 2026

Status: prepared for owner design review; not implementation or launch approval.

## Connection contract
The table below is the complete baseline control map for 03. Every listed control is a prototype edge, subject to role/state eligibility. In-place transitions must visibly change the relevant state rather than appear inert. Every modal also has Cancel → source with focus restored; every drilldown has Back → source; list filters update the same list; language changes retain context. These inherited controls are not repeated in each row.

X01 resolves to the actual originating record: Umrah → U05/U06, Learn → L05 or L10, Requests → R07/R08, public profile → U03/L03/R03, staff → originating authorized A-screen. It is not a destination blank screen. Capture `return_to`, record reference, division, role and locale in the design connection manifest. Denied or unavailable context goes to X04. Do not send staff through public login: staff session expiry returns A01.

AU06 customer success → C01 or saved authorized intent; provider success → P01 or pending application; a teacher required to finish setup returns P03. Customer signup → AU07 then saved intent, revalidated. Staff authentication uses A01 only. F01 Back returns to originating booking/package review. F03 paid return follows its record's division and purchase type; failed/expired returns cannot expose a confirmed workspace.

Prototype cross-role transitions use a labelled scenario-controller switch, outside product navigation. Never add “Act as admin” or “Approve myself” to product UI to simulate another actor. Synthetic event controls such as “Simulate signed payment confirmation” belong to the prototype controller, not production design.

## All control edges
| Source | Control → target | Eligibility/annotation |
|---|---|---|
| H01 | Umrah → U01 | BR01/BR10 | 
| H01 | Learn → L01 | BR01/BR10 | 
| H01 | Requests → R01 | BR01/BR10 | 
| H01 | About → H02 | BR01/BR10 | 
| H01 | Help → H03 | BR01/BR10 | 
| H01 | Sign in → AU01 | BR01/BR10 | 
| H01 | Become a provider → H04 | BR01/BR10 | 
| H02 | Browse → H01 | BR01/BR10 | 
| H02 | Help → H03 | BR01/BR10 | 
| H03 | Read guide → H05 | Q12 | 
| H03 | Contact → S03 | Q12 | 
| H03 | Sign in → AU01 | Q12 | 
| H04 | Apply → AU03 | BR04/BR07 | 
| H04 | Existing provider sign in → AU01 | BR04/BR07 | 
| H05 | Back → H03 | Q04/Q05/Q09/Q12; no invented legal text | 
| H05 | Support → S03 | Q04/Q05/Q09/Q12; no invented legal text | 
| AU01 | Submit → AU06 | BR02; AU06 bypass only when not required | 
| AU01 | Register → AU02 | BR02; AU06 bypass only when not required | 
| AU01 | Forgot password → AU04 | BR02; AU06 bypass only when not required | 
| AU02 | Create → AU07 | BR02/Q12 | 
| AU02 | Sign in → AU01 | BR02/Q12 | 
| AU03 | Create → P02 | BR02/BR04 | 
| AU03 | Sign in → AU01 | BR02/BR04 | 
| AU04 | Submit → AU04 | Q12; never disclose account existence | 
| AU04 | Back → AU01 | Q12; never disclose account existence | 
| AU05 | Save → AU01 | Q12 | 
| AU05 | Request link → AU04 | Q12 | 
| AU06 | Verify → C01 | LL02/BR03; role-specific return; no staff public redirect | 
| AU06 | Provider return → P01 | LL02/BR03; role-specific return; no staff public redirect | 
| AU06 | Setup done → P03 | LL02/BR03; role-specific return; no staff public redirect | 
| AU06 | Help → S03 | LL02/BR03; role-specific return; no staff public redirect | 
| AU07 | Save → C01 | BR02; intent may target U04/R06 instead | 
| AU07 | Continue saved intent → L04 | BR02; intent may target U04/R06 instead | 
| U01 | Find provider → U02 | UM01 | 
| U01 | Help → H03 | UM01 | 
| U02 | Open provider → U03 | UM01/BR06 | 
| U02 | Clear filters → U02 | UM01/BR06 | 
| U03 | Request → U04 | UM01/BR05 | 
| U03 | View reviews → S06 | UM01/BR05 | 
| U03 | Back → U02 | UM01/BR05 | 
| U04 | Submit → U05 | UM03; preserve existing validation | 
| U04 | Edit service → U03 | UM03; preserve existing validation | 
| U04 | Sign in → AU01 | UM03; preserve existing validation | 
| U05 | Pay → F01 | UM02/Q04; message only paid eligible | 
| U05 | Track → U06 | UM02/Q04; message only paid eligible | 
| U05 | Cancel → U09 | UM02/Q04; message only paid eligible | 
| U05 | Message → S02 | UM02/Q04; message only paid eligible | 
| U05 | Help → S03 | UM02/Q04; message only paid eligible | 
| U06 | Evidence → U07 | UM04/Q04 | 
| U06 | Confirm → U08 | UM04/Q04 | 
| U06 | Message → S02 | UM04/Q04 | 
| U06 | Report → S04 | UM04/Q04 | 
| U07 | Upload or retry → U07 | UM04; all required stages gate confirmation | 
| U07 | Continue → U08 | UM04; all required stages gate confirmation | 
| U07 | Back → U06 | UM04; all required stages gate confirmation | 
| U08 | Confirm → U08 | UM04; no unilateral completion | 
| U08 | Completed detail → U05 | UM04; no unilateral completion | 
| U08 | Review → S06 | UM04; no unilateral completion | 
| U08 | Dispute → S04 | UM04; no unilateral completion | 
| U09 | Confirm cancellation → F04 | Q04; no Learn tiers | 
| U09 | Keep booking → U05 | Q04; no Learn tiers | 
| U09 | Help → S03 | Q04; no Learn tiers | 
| L01 | Teachers → L02 | LL01 | 
| L01 | Teach → H04 | LL01 | 
| L01 | Subject → L02 | LL01 | 
| L02 | Teacher → L03 | LL01/BR10 | 
| L02 | Clear → L02 | LL01/BR10 | 
| L02 | Mobile filters → L02 | LL01/BR10 | 
| L03 | Select lesson → L04 | LL02/LL03/LL05 | 
| L03 | Package → L09 | LL02/LL03/LL05 | 
| L03 | Reviews → S06 | LL02/LL03/LL05 | 
| L04 | Request → L05 | LL04/LL05/LL11/Q09 | 
| L04 | Sign in → AU01 | LL04/LL05/LL11/Q09 | 
| L04 | Change teacher → L03 | LL04/LL05/LL11/Q09 | 
| L04 | Package → L10 | LL04/LL05/LL11/Q09 | 
| L05 | Pay → F01 | LL04/LL20/Q06 | 
| L05 | Classroom → L06 | LL04/LL20/Q06 | 
| L05 | Reschedule or cancel → L08 | LL04/LL20/Q06 | 
| L05 | Message → S02 | LL04/LL20/Q06 | 
| L05 | Package → L10 | LL04/LL20/Q06 | 
| L05 | Completion → L07 | LL04/LL20/Q06 | 
| L06 | Join demo meeting → X02 | LL13/Q09/Q10 | 
| L06 | Check in → L06 | LL13/Q09/Q10 | 
| L06 | Materials → C06 | LL13/Q09/Q10 | 
| L06 | Report → L07 | LL13/Q09/Q10 | 
| L06 | Completion → L07 | LL13/Q09/Q10 | 
| L07 | Confirm completion → L05 | LL08/LL14/Q06 | 
| L07 | Submit concern → S04 | LL08/LL14/Q06 | 
| L07 | Review → S06 | LL08/LL14/Q06 | 
| L07 | Earnings → P11 | LL08/LL14/Q06 | 
| L08 | Confirm cancel → F04 | LL06/LL07/LL09/Q02/Q06 | 
| L08 | Request new time → L05 | LL06/LL07/LL09/Q02/Q06 | 
| L08 | Keep → L05 | LL06/LL07/LL09/Q02/Q06 | 
| L09 | Buy → F01 | LL10/LL12 | 
| L09 | Back → L03 | LL10/LL12 | 
| L10 | Book with credit → L04 | LL10/LL11/LL12/Q02 | 
| L10 | Refund preview → F04 | LL10/LL11/LL12/Q02 | 
| L10 | Teacher → L03 | LL10/LL11/LL12/Q02 | 
| R01 | Services → R02 | LR01/LR02/LR05 | 
| R01 | Providers → R02 | LR01/LR02/LR05 | 
| R01 | Offer services → H04 | LR01/LR02/LR05 | 
| R02 | Service → R04 | LR01/LR03 | 
| R02 | Professional → R03 | LR01/LR03 | 
| R02 | Clear → R02 | LR01/LR03 | 
| R03 | Service → R04 | LR03 | 
| R03 | Request quote → R05 | LR03 | 
| R03 | Reviews → S06 | LR03 | 
| R04 | Select → R06 | LR04/LR05/LR09/Q05 | 
| R04 | Custom quote → R05 | LR04/LR05/LR09/Q05 | 
| R04 | Provider → R03 | LR04/LR05/LR09/Q05 | 
| R05 | Submit request → R05 | LR06/Q07 | 
| R05 | Accept current offer → R06 | LR06/Q07 | 
| R05 | Provider quote inbox → P17 | LR06/Q07 | 
| R05 | Help → S03 | LR06/Q07 | 
| R06 | Submit → R07 | LR05/LR07/Q05/Q07 | 
| R06 | Edit → R04 | LR05/LR07/Q05/Q07 | 
| R06 | Sign in → AU01 | LR05/LR07/Q05/Q07 | 
| R07 | Pay → F01 | LR07/Q05/Q07 | 
| R07 | Workspace → R08 | LR07/Q05/Q07 | 
| R07 | Cancel → F04 | LR07/Q05/Q07 | 
| R07 | Help → S03 | LR07/Q05/Q07 | 
| R08 | Message → S02 | LR08/LR09 | 
| R08 | Deliver or review → R09 | LR08/LR09 | 
| R08 | Meet → R10 | LR08/LR09 | 
| R08 | Report → S04 | LR08/LR09 | 
| R08 | Order → R07 | LR08/LR09 | 
| R09 | Provider submit → R09 | LR09/LR10/LR11/Q05/Q07 | 
| R09 | Customer approve → R11 | LR09/LR10/LR11/Q05/Q07 | 
| R09 | Request revision → R08 | LR09/LR10/LR11/Q05/Q07 | 
| R09 | Report → S04 | LR09/LR10/LR11/Q05/Q07 | 
| R09 | Intervention → R12 | LR09/LR10/LR11/Q05/Q07 | 
| R10 | Join demo → X02 | LR08/Q10 | 
| R10 | Back → R08 | LR08/Q10 | 
| R10 | Help → S03 | LR08/Q10 | 
| R11 | Confirm approval → R07 | LR10/LR12 | 
| R11 | Return → R09 | LR10/LR12 | 
| R11 | Review → S06 | LR10/LR12 | 
| R12 | Submit → S04 | LR11/Q07 | 
| R12 | Back → R09 | LR11/Q07 | 
| C01 | Orders → C09 | BR02 | 
| C01 | Learning → C02 | BR02 | 
| C01 | Messages → S01 | BR02 | 
| C01 | Payments → F05 | BR02 | 
| C01 | Settings → S08 | BR02 | 
| C01 | Alerts → S07 | BR02 | 
| C02 | Lessons → C03 | LL18 | 
| C02 | Goals → C04 | LL18 | 
| C02 | Homework → C05 | LL18 | 
| C02 | Materials → C06 | LL18 | 
| C02 | Progress → C07 | LL18 | 
| C02 | Family → C08 | LL18 | 
| C02 | Packages → L10 | LL18 | 
| C03 | Lesson → L05 | LL18/BR11 | 
| C03 | Teacher → L03 | LL18/BR11 | 
| C03 | Book → L04 | LL18/BR11 | 
| C03 | Package → L10 | LL18/BR11 | 
| C04 | Open goal → C04 | LL18; student cannot invent teacher records | 
| C04 | Lesson → L05 | LL18; student cannot invent teacher records | 
| C04 | Homework → C05 | LL18; student cannot invent teacher records | 
| C05 | Submit or revise → C05 | LL18/Q12 | 
| C05 | Materials → C06 | LL18/Q12 | 
| C05 | Message → S02 | LL18/Q12 | 
| C06 | Open demo file → X03 | LL18/BR11/Q12 | 
| C06 | Lesson → L05 | LL18/BR11/Q12 | 
| C06 | Support → S03 | LL18/BR11/Q12 | 
| C07 | Goal → C04 | LL18/LL16 | 
| C07 | Homework → C05 | LL18/LL16 | 
| C07 | Lesson → C03 | LL18/LL16 | 
| C07 | Switch learner → C08 | LL18/LL16 | 
| C08 | Save → C08 | LL16/LL17/Q09 | 
| C08 | View progress → C07 | LL16/LL17/Q09 | 
| C08 | Book → L04 | LL16/LL17/Q09 | 
| C08 | Report → S05 | LL16/LL17/Q09 | 
| C09 | Umrah → U05 | BR01/BR05 | 
| C09 | Lesson → L05 | BR01/BR05 | 
| C09 | Project → R07 | BR01/BR05 | 
| C09 | Payments → F05 | BR01/BR05 | 
| P01 | Memberships → P02 | BR04 | 
| P01 | Profile → P05 | BR04 | 
| P01 | Offers → P06 | BR04 | 
| P01 | Bookings → P07 | BR04 | 
| P01 | Availability → P08 | BR04 | 
| P01 | Earnings → P11 | BR04 | 
| P01 | Learn → P14 | BR04 | 
| P01 | Quotes → P17 | BR04 | 
| P02 | Apply → P03 | BR04 | 
| P02 | Status → P04 | BR04 | 
| P02 | Dashboard → P01 | BR04 | 
| P03 | Next or save → P03 | BR04/LL02/LR03/Q09/Q12 | 
| P03 | 2FA → AU06 | BR04/LL02/LR03/Q09/Q12 | 
| P03 | Review → P04 | BR04/LL02/LR03/Q09/Q12 | 
| P03 | Cancel → P02 | BR04/LL02/LR03/Q09/Q12 | 
| P04 | Submit → P04 | BR04 | 
| P04 | Supply information → P03 | BR04 | 
| P04 | Approved dashboard → P01 | BR04 | 
| P04 | Appeal → S03 | BR04 | 
| P05 | Save → P05 | BR10/LR03/LL02 | 
| P05 | Preview teacher → L03 | BR10/LR03/LL02 | 
| P05 | Preview professional → R03 | BR10/LR03/LL02 | 
| P05 | Preview Umrah → U03 | BR10/LR03/LL02 | 
| P06 | Edit → P06 | BR06/LL03/LL10/LR04; no historical overwrite | 
| P06 | Preview → L03 | BR06/LL03/LL10/LR04; no historical overwrite | 
| P06 | Requests preview → R04 | BR06/LL03/LL10/LR04; no historical overwrite | 
| P06 | Umrah preview → U03 | BR06/LL03/LL10/LR04; no historical overwrite | 
| P07 | Accept or reject → P07 | UM02/LL04/LR07 | 
| P07 | Umrah → U05 | UM02/LL04/LR07 | 
| P07 | Lesson → L05 | UM02/LL04/LR07 | 
| P07 | Project → R07 | UM02/LL04/LR07 | 
| P07 | Message → S02 | UM02/LL04/LR07 | 
| P08 | Save → P08 | LL04; do not invalidate existing bookings | 
| P08 | Booking → P07 | LL04; do not invalidate existing bookings | 
| P08 | Calendar connection → P10 | LL04; do not invalidate existing bookings | 
| P09 | Report → S03 | LL19/LR13; no direct delete negative review | 
| P09 | View public → L03 | LL19/LR13; no direct delete negative review | 
| P10 | Connect demo → X02 | LL13/Q10; no real OAuth in prototype | 
| P10 | Save manual link → P10 | LL13/Q10; no real OAuth in prototype | 
| P10 | Lesson → L06 | LL13/Q10; no real OAuth in prototype | 
| P10 | Project → R10 | LL13/Q10; no real OAuth in prototype | 
| P11 | Withdraw → P12 | BR07/LL15/LR12/Q03 | 
| P11 | Transaction → F05 | BR07/LL15/LR12/Q03 | 
| P11 | Support → S03 | BR07/LL15/LR12/Q03 | 
| P12 | Preview → P12 | LL15/LR12/Q03; no live payout | 
| P12 | Submit → P12 | LL15/LR12/Q03; no live payout | 
| P12 | History → P13 | LL15/LR12/Q03; no live payout | 
| P12 | Help → S03 | LL15/LR12/Q03; no live payout | 
| P13 | New request → P12 | Q03; approval is not paid | 
| P13 | Earnings → P11 | Q03; approval is not paid | 
| P13 | Support → S03 | Q03; approval is not paid | 
| P14 | Students → P15 | LL02/LL18 | 
| P14 | Learning → P16 | LL02/LL18 | 
| P14 | Bookings → P07 | LL02/LL18 | 
| P14 | Availability → P08 | LL02/LL18 | 
| P14 | Offers → P06 | LL02/LL18 | 
| P14 | Calendar → P10 | LL02/LL18 | 
| P15 | Manage learning → P16 | LL16/LL18; no unrelated learner access | 
| P15 | Lesson → L05 | LL16/LL18; no unrelated learner access | 
| P15 | Message → S02 | LL16/LL18; no unrelated learner access | 
| P15 | Safeguarding → S05 | LL16/LL18; no unrelated learner access | 
| P16 | Save → P16 | LL18/Q12; visibility explicit | 
| P16 | Review submission → P16 | LL18/Q12; visibility explicit | 
| P16 | Student → P15 | LL18/Q12; visibility explicit | 
| P16 | Shared preview → C06 | LL18/Q12; visibility explicit | 
| P17 | Respond → R05 | LR06/Q07 | 
| P17 | Project → P18 | LR06/Q07 | 
| P17 | Help → S03 | LR06/Q07 | 
| P18 | Workspace → R08 | LR10/LR11 | 
| P18 | Delivery → R09 | LR10/LR11 | 
| P18 | Intervention → R12 | LR10/LR11 | 
| P18 | Earnings → P11 | LR10/LR11 | 
| F01 | Continue → F02 | BR07/LL04/LR07/Q01/Q04/Q07 | 
| F01 | Back → X01 | BR07/LL04/LR07/Q01/Q04/Q07 | 
| F01 | Help → S03 | BR07/LL04/LR07/Q01/Q04/Q07 | 
| F02 | Simulate return → F03 | BR09; no real payment | 
| F02 | Simulate failure → F03 | BR09; no real payment | 
| F02 | Cancel → F03 | BR09; no real payment | 
| F03 | Learn → L05 | BR11; return target from record | 
| F03 | Umrah → U05 | BR11; return target from record | 
| F03 | Requests → R07 | BR11; return target from record | 
| F03 | Package → L10 | BR11; return target from record | 
| F03 | Retry → F01 | BR11; return target from record | 
| F03 | Support → S03 | BR11; return target from record | 
| F04 | Confirm request → F04 | LL06/LL12/Q02/Q04/Q05 | 
| F04 | Receipt → F05 | LL06/LL12/Q02/Q04/Q05 | 
| F04 | Booking → X01 | LL06/LL12/Q02/Q04/Q05 | 
| F04 | Support → S03 | LL06/LL12/Q02/Q04/Q05 | 
| F05 | Record → X01 | BR05/BR08; no sensitive card data | 
| F05 | Support → S03 | BR05/BR08; no sensitive card data | 
| F05 | Back → C01 | BR05/BR08; no sensitive card data | 
| S01 | Open → S02 | LL20/LR08/BR11 | 
| S01 | Orders → C09 | LL20/LR08/BR11 | 
| S02 | Send → S02 | BR11/LL16/LL20/LR08 | 
| S02 | Attachment → X03 | BR11/LL16/LL20/LR08 | 
| S02 | Report → S03 | BR11/LL16/LL20/LR08 | 
| S02 | Safeguarding → S05 | BR11/LL16/LL20/LR08 | 
| S02 | Context → X01 | BR11/LL16/LL20/LR08 | 
| S03 | Submit → S03 | Q12; no guaranteed SLA | 
| S03 | Open ticket → S03 | Q12; no guaranteed SLA | 
| S03 | Context → X01 | Q12; no guaranteed SLA | 
| S04 | Submit → S04 | LL14/LR11/Q04/Q05/Q06 | 
| S04 | Add evidence → S04 | LL14/LR11/Q04/Q05/Q06 | 
| S04 | Context → X01 | LL14/LR11/Q04/Q05/Q06 | 
| S04 | Support → S03 | LL14/LR11/Q04/Q05/Q06 | 
| S05 | Submit → S05 | LL16/Q09; not a general finance ticket | 
| S05 | Support → S03 | LL16/Q09; not a general finance ticket | 
| S05 | Back → X01 | LL16/Q09; not a general finance ticket | 
| S06 | Submit → S06 | LL19/LR13/BR10 | 
| S06 | Report → S03 | LL19/LR13/BR10 | 
| S06 | Context → X01 | LL19/LR13/BR10 | 
| S07 | Open context → X01 | BR11/Q12 | 
| S07 | Mark read → S07 | BR11/Q12 | 
| S07 | Preferences → S08 | BR11/Q12 | 
| S08 | Save → S08 | BR02/LL02/Q12 | 
| S08 | 2FA → AU06 | BR02/LL02/Q12 | 
| S08 | Revoke session → S08 | BR02/LL02/Q12 | 
| S08 | Privacy/support → S03 | BR02/LL02/Q12 | 
| S08 | Sign out → H01 | BR02/LL02/Q12 | 
| A01 | Verify → A02 | BR03 | 
| A01 | Failed or denied → X04 | BR03 | 
| A02 | Verification → A03 | BR03/BR11 | 
| A02 | Moderation → A04 | BR03/BR11 | 
| A02 | Finance → A05 | BR03/BR11 | 
| A02 | Cases → A06 | BR03/BR11 | 
| A02 | Withdrawals → A07 | BR03/BR11 | 
| A02 | Support → A08 | BR03/BR11 | 
| A02 | Accounts → A09 | BR03/BR11 | 
| A02 | Safeguarding → A10 | BR03/BR11 | 
| A02 | Audit → A11 | BR03/BR11 | 
| A03 | Approve or reject → A03 | BR04/LL02/LL16 | 
| A03 | Request information → A03 | BR04/LL02/LL16 | 
| A03 | Suspend → A09 | BR04/LL02/LL16 | 
| A03 | Audit → A11 | BR04/LL02/LL16 | 
| A04 | Resolve → A04 | BR10/LL19; no religious facial inference | 
| A04 | Account → A09 | BR10/LL19; no religious facial inference | 
| A04 | Audit → A11 | BR10/LL19; no religious facial inference | 
| A05 | Review case → A06 | BR07/BR11/Q01/Q02/Q04 | 
| A05 | Refund review → A05 | BR07/BR11/Q01/Q02/Q04 | 
| A05 | Withdrawals → A07 | BR07/BR11/Q01/Q02/Q04 | 
| A05 | Audit → A11 | BR07/BR11/Q01/Q02/Q04 | 
| A06 | Request evidence → A06 | LR11/LL14/Q05/Q06; no auto completion | 
| A06 | Freeze → A06 | LR11/LL14/Q05/Q06; no auto completion | 
| A06 | Resolve → A06 | LR11/LL14/Q05/Q06; no auto completion | 
| A06 | Audit → A11 | LR11/LL14/Q05/Q06; no auto completion | 
| A07 | Approve or reject → A07 | Q03; no live execution in prototype | 
| A07 | Reconciliation → A05 | Q03; no live execution in prototype | 
| A07 | Audit → A11 | Q03; no live execution in prototype | 
| A08 | Reply → A08 | Q12; no unrestricted child evidence | 
| A08 | Escalate → A06 | Q12; no unrestricted child evidence | 
| A08 | Audit → A11 | Q12; no unrestricted child evidence | 
| A09 | Apply restriction → A09 | BR04/BR11; preserve existing obligations | 
| A09 | Verify → A03 | BR04/BR11; preserve existing obligations | 
| A09 | Audit → A11 | BR04/BR11; preserve existing obligations | 
| A10 | Record action → A10 | Q09; no general staff access | 
| A10 | Audit → A11 | Q09; no general staff access | 
| A11 | Open authorized record → X01 | BR11; no edit/delete audit controls | 
| A11 | Back → A02 | BR11; no edit/delete audit controls | 
| X01 | Customer overview → C01 | Branch destination resolved by context in 06 | 
| X01 | Provider overview → P01 | Branch destination resolved by context in 06 | 
| X01 | Help → S03 | Branch destination resolved by context in 06 | 
| X02 | Lesson return → L06 | Q10 | 
| X02 | Calendar return → P10 | Q10 | 
| X02 | Project return → R10 | Q10 | 
| X03 | Return → X01 | BR11/Q12 | 
| X03 | Retry → X03 | BR11/Q12 | 
| X03 | Help → S03 | BR11/Q12 | 
| X04 | Sign in → AU01 | BR11/Q12 | 
| X04 | Retry → X01 | BR11/Q12 | 
| X04 | Home → H01 | BR11/Q12 | 
| X04 | Help → S03 | BR11/Q12 | 

## Connected end-to-end scenarios
| Journey | Ordered happy path | Required alternatives / recovery |
|---|---|---|
| J01 Discover and authenticate | H01 → L01 → L02 → L03 → L04 → AU01 → AU07/return → L04 | Wrong password, AU04/AU05 expired reset, AU06, slot lost after login, X04 session expiry |
| J02 Provider approval | H04 → AU03 → P02 → P03 → AU06 → P04; staff A01 → A02 → A03; provider P04 → P01 → P05 → P06 | Missing document, upload rejected, more info, rejected appeal, suspended membership, another division still unapproved |
| J03 Umrah paid fulfillment | U01 → U02 → U03 → U04 → U05 → F01 → F02 → F03 → U05; provider P07 accepts → U06 → U07 → U08 both confirmations → U05 → S06 | Acceptance before payment variant; rejection/expiry after payment → F04 pending; missing proof disables confirmation; one confirmation waits; cancellation Q04 |
| J04 Learn paid lesson | L01 → L02 → L03 → L04 → L05 requested; provider P07 accepts; L05 → F01 → F02 → F03 checking/paid → L05 → L06 → X02 → L07 → S06; provider P11 → P12 | Acceptance expiry, 4h lead restriction, 1h cutoff, failed checkout, duplicate attempt, missing meeting link/manual fallback, no-show/technical concern |
| J05 Trial and package | Trial L03 → L04 → L05 → provider acceptance → L06 without payment; package L03 → L09 → F01 → F03 → L10 → L04 reserve → L05 → L07 redeem | Already-used trial; restored trial eligibility; last-credit conflict; rejected booking releases credit; voluntary/teacher refund previews F04 |
| J06 Reschedule and cancel | L05 → L08 preview → proposed time → teacher P07 decision → L05 updated | Teacher decline keeps original; slot conflict; max two changes; late cancellation lock; ≥24h/12–24h/<12h refund branches F04 |
| J07 Homework learning cycle | P14 → P15 → P16 goal/assignment; customer C02 → C04 → C05 submit; teacher P16 review/revision; customer C05 revise; teacher P16 complete; C07 progress | Invalid upload, failed submit retains draft, unauthorized learner, private note excluded from C06, no data progress |
| J08 Parent-managed learning | C08 demo profile → L02 screened teacher → L04 parent booking → L06 parent supervision → C05 homework → C07 → S05 report; A10 restricted review | Real feature disabled; unscreened teacher blocked; sibling data isolation; no independent child inbox; unauthorized staff denied |
| J09 Requests service/quote | R01 → R02 → R03/R04 → R05 optional quote → R06 → R07; provider P07 acceptance; F01 → F03 → R08 → R09 → R11 explicit approval → R07 → P11 | Expired offer, revised quote must be accepted, unpaid workspace blocked, revision loop R09 → R08 → R09, out-of-scope support |
| J09b Stalled approval | R09 delivery → 7-day eligible fixture → R12 → S04; staff A06 review/freeze/resolution → A11; R07/P11 reflects decision | Day <7 disabled; revision request changes eligibility per Q07; no timer transition to completed/available; insufficient evidence stays under review |
| J10 Withdrawals | P11 eligible → P12 request → P13 reserved; staff A07 approve; P13 processing → paid confirmation fixture | <$25, frozen balance, concurrent reservation, unverified method Q03, rejected, payout failed/restored; approval alone not paid |
| J11 Communication and support | S07 → authorized context → S01 → S02 → S03/S04; completed record → S06 | Unpaid thread disabled, message failure/retry, expired attachment, duplicate review, reported review moderated A04, safe unavailable notification target |
| J12 Staff operations | A01 2FA → A02 → role queue → decision preview → reason/confirmation → A11 | Non-staff denial, missing 2FA, role mismatch, stale record/conflict, action failure, no arbitrary paid override, safeguarding separation |

## Guarded state-transition specification
| Event | Required source state/actor | Target and rejected outcome |
|---|---|---|
| Learn request | Customer, valid offer/slot, ≥4h, eligible learner | Requested/held; conflict stays L04 with refreshed availability |
| Accept lesson | Assigned approved teacher, before acceptance deadline | Awaiting payment (or eligible trial/credit branch); expired → released reservation |
| Verify payment | Simulated authoritative event, matching reference/amount/currency | Paid+confirmed if valid; mismatch → reconciliation, not confirmed |
| Payment return only | Customer returns from payment boundary | Checking until authoritative fixture; never instantly paid |
| Reschedule accepted | Assigned teacher, valid proposed slot, allowed count | Atomic replacement, increment completed count; reject keeps original |
| Package reserve/redeem | Available entitlement / eligible completed lesson | Reserve then redeem once; conflict refreshes ledger, never negative |
| Learn completion | Assigned teacher, valid lesson state | Delivery completion + pending settlement; dispute deadline from server |
| Withdrawal requested | Provider owns eligible available funds | Reserved; repeat does not reserve twice; freeze/conflict rejects |
| Requests delivery | Assigned provider, paid active order | Delivered awaiting explicit approval; revision returns active work |
| Seven-day inactivity | Eligible delivered order | Enable provider intervention only; no completion/settlement mutation |
| Approve project | Owning customer, current delivered version | Completed + pending three-day settlement; stale version requires refresh |
| Staff resolution | Authorized 2FA staff, reviewed evidence and reason | Audited resolution; money movement remains separately verified |
| Umrah completion | Paid, accepted, required proof, participant | Record own confirmation; complete only once both present |

## Reconnection QA
Deep-link directly into each protected screen, then switch to an unauthorized fixture: X04 without record disclosure. Refresh each pending payment state: it remains pending until authoritative fixture changes. Back out of each dialog: no mutation. Change locale mid-booking: same order/amount/deadline. Follow support/receipt/notification back to original record. Reset scenario fixtures between journeys. Every state requiring an unresolved policy is labelled gated and excluded from claims of final policy approval.
