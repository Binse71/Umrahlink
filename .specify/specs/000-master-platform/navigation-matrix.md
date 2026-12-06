# Umrah Link — Route Inventory & Navigation Return-Path Matrix (Phase 12.1N)

> **Shared navigation helper:** `frontend/lib/navigation.ts` (`resolveReturnPath`, `withReturnTo`, `buildCurrentPath`, `isSafeInternalPath`, `useUnsavedChangesWarning`) + `frontend/lib/auth-client.ts` (`buildSignInUrl`).
> **Return Priority:**
> 1. Valid originating page (`returnTo` / `from` / `next`), rejecting external URLs, protocol-relative paths, and auth loops.
> 2. Valid parent workspace or workflow destination.
> 3. Canonical division homepage or account dashboard.

## 1. Public & Core Platform Routes

| Route | Purpose | Permitted Users | Entry Points | Primary Action | Forward Destinations | Return Destinations | Direct-Entry Fallback / Status |
|---|---|---|---|---|---|---|---|
| `/` | Platform homepage | All | Logo, direct URL | Explore divisions / Support Us | `/umrah`, `/learn`, `/requests`, `/become-provider`, `/support-us?returnTo=/` | N/A (canonical root) | Active |
| `/guide` | Platform help & legal guide | All | Header (`Help`), Footer | Read platform & safety terms | `/umrah`, `/learn`, `/requests`, `/support-us` | `/` | Active |
| `/support-us` | Voluntary community contributions | All | Desktop & Mobile Nav, Homepage, Customer/Provider Dashboards, Footer | Select amount & contribute | Stripe checkout (`?status=success` / `cancelled`) | `returnTo` → active dashboard or `/` | Active |

## 2. Authentication & Account Entry Routes

| Route | Purpose | Permitted Users | Entry Points | Primary Action | Forward Destinations | Return Destinations | Direct-Entry Fallback / Status |
|---|---|---|---|---|---|---|---|
| `/signin` | Sign in (email/password & Google OAuth) | Guests (authenticated redirect away) | Header, auth-gated actions (`buildSignInUrl`) | Authenticate | Validated `?next=` → `/dashboard` | `/` | Active (`AuthPortal`) |
| `/signup` | Unified account creation | Guests | Header, `/signin` | Create one Umrah Link account | Validated `?next=` → `/dashboard` | `/signin` | Active (`AuthPortal`) |
| `/signup/customer` | Customer-context account creation | Guests | Deep links | Create account | Validated `?next=` → `/dashboard/customer` | `/signup` | Preserved contextual alias |
| `/signup/provider` | Provider-context account creation | Guests | Deep links | Create account & apply | Validated `?next=` → `/become-provider` | `/signup` | Preserved contextual alias |
| `/auth` | Unified auth entry | Guests | Direct/legacy links | Sign in or sign up | Validated `?next=` → `/dashboard` | `/` | Preserved alias (`AuthPortal`) |
| `/password/forgot` | Password reset request | Guests | `/signin` | Request reset email | `/password/reset` | `/signin` | Active |
| `/password/reset` | Complete password reset | Guests | Email link | Set new password | `/signin` | `/signin` | Active |

## 3. Unified Dashboards & Cross-Division Account Routes

| Route | Purpose | Permitted Users | Entry Points | Primary Action | Forward Destinations | Return Destinations | Direct-Entry Fallback / Status |
|---|---|---|---|---|---|---|---|
| `/dashboard` | Role/mode-aware router | Authenticated | Header (`Dashboard`), post-auth | Redirect by role & `active_workspace_mode` | `/staff-portal`, `/dashboard/provider`, `/dashboard/customer` | `/signin` if unauthenticated | Canonical redirector |
| `/dashboard/customer` | Customer unified dashboard | Authenticated (non-staff) | `/dashboard`, mode switch, header | View activity & jump to division services | `/marketplace`, `/learn/teachers`, `/requests`, `/bookings`, `/messages`, `/support-us?returnTo=/dashboard/customer` | `/` | Active |
| `/dashboard/provider` | Provider unified dashboard | Authenticated (non-staff) | `/dashboard`, mode switch, header | Open approved workspaces or check application status | `/dashboard/provider/manage`, `/dashboard/learn/teacher`, `/dashboard/requests/provider`, division `/apply?returnTo=/dashboard/provider`, `/support-us?returnTo=/dashboard/provider` | `/dashboard/customer` (mode switch) | Active |
| `/become-provider` | Division-selection gateway | All | Footer, Homepage | Choose one division to apply or open workspace | `/umrah/apply?returnTo=/become-provider`, `/learn/apply?returnTo=/become-provider`, `/requests/apply?returnTo=/become-provider` | `/dashboard/provider` or `/` | Pure gateway (no duplicate form) |
| `/settings` | Shared account, 2FA & memberships | Authenticated | Account dropdown, Mobile drawer, workspaces | Manage profile, 2FA, language, memberships | `/finances` (only if `has_historical_finances`) | `returnTo` → active dashboard (`/dashboard/provider` or `/dashboard/customer`) | Supports `?section=` deep link |
| `/finances` | Historical balances & withdrawals | Eligible historical accounts | Conditional links from `/dashboard/provider`, `/settings`, `/dashboard/learn/teacher` | View legacy ledger / request withdrawal | `/settings` | `/dashboard/provider` | Restricted/conditional |
| `/messages` | Unified split-pane inbox | Authenticated (non-staff) | Header (`Messages`), Mobile drawer, bookings, notifications | Search, filter, message participants | `View booking` (`/bookings/[id]?returnTo=/messages?thread=[id]`) | Mobile `All conversations` vs `returnTo` (`Return`) | Supports `?thread=` & `?booking=` |
| `/messages/[threadId]` | Legacy thread deep link | Authenticated | Notifications, bookmarks | Redirect to canonical inbox | `/messages?thread=[threadId]` (preserving `returnTo`) | `/messages` | Safe canonical redirect |
| `/notifications` | Actionable notifications list | Authenticated | Header bell, Mobile drawer | Open target resource / mark read | Actionable booking/lesson/order/thread/dispute/workspace with `returnTo=/notifications` | `/dashboard` (or `/staff-portal` for staff) | Active |
| `/disputes` | Dispute list & creation | Authenticated | Bookings, Footer | View or open dispute | `/disputes/[id]` | `/bookings` or `/dashboard` | Active |
| `/disputes/[id]` | Dispute detail & evidence | Dispute participants | `/disputes`, notifications | View decision / upload evidence | `/bookings/[id]` | `/disputes` | Active |

## 4. Umrah Services Routes

| Route | Purpose | Permitted Users | Entry Points | Primary Action | Forward Destinations | Return Destinations | Direct-Entry Fallback / Status |
|---|---|---|---|---|---|---|---|
| `/umrah` | Umrah Services division homepage | All | Primary nav, Footer, Homepage | Browse services or apply/manage | `/marketplace`, `/marketplace?service_type=...`, `/umrah/apply?returnTo=/umrah` (or `/dashboard/provider/manage` if approved) | `/` | Active |
| `/marketplace` | Umrah service discovery | All | `/umrah`, Homepage, Customer dashboard | Search & filter services (URL-synced) | `/services/[id]?returnTo=...`, `/providers/[id]?returnTo=...`, `/bookings/new?service=...&returnTo=...` | `/umrah` | Preserves `q`, `service_type`, `city_scope`, `language`, `max_price`, `sort` |
| `/services/[id]` | Umrah service details | All | `/marketplace`, `/providers/[id]` | Review details & start booking | `/bookings/new?service=[id]&returnTo=/services/[id]`, `/providers/[id]?returnTo=/services/[id]` | `returnTo` → `/marketplace` → `/umrah` | Active |
| `/providers/[id]` | Umrah provider public profile | All | `/marketplace`, `/services/[id]` | Inspect provider & services | `/services/[id]?returnTo=/providers/[id]` | `returnTo` → `/marketplace` → `/umrah` | Active |
| `/bookings/new` | Umrah booking request form | Authenticated | `/services/[id]`, `/marketplace` | Submit booking request | `/bookings/[id]` | `returnTo` → `/services/[id]` → `/marketplace` | Auth-preserved via `buildSignInUrl` |
| `/bookings` | Customer/provider bookings list | Authenticated | Customer/Provider dashboards, Mobile drawer | Filter & open booking | `/bookings/[id]?returnTo=/bookings` | `/dashboard` | Active |
| `/bookings/[id]` | Booking lifecycle & 4-stage Badal evidence | Booking participants | `/bookings`, `/messages`, notifications | Accept/complete/upload evidence/review | `/disputes?booking=[id]`, `/messages?booking=[id]` | `returnTo` → `/bookings` → `/dashboard` | Active |
| `/umrah/apply` | Dedicated Umrah provider application | Authenticated (non-approved) | `/umrah`, `/dashboard/provider`, `/become-provider` | Complete 5-step application (`Previous` / `Continue`) | `/dashboard/provider/manage` (if approved) | `Exit application`: `returnTo` → `/dashboard/provider` → `/umrah` | Unsaved draft warning; approved bypass |
| `/dashboard/provider/manage` | Umrah Services provider workspace | Approved Umrah providers | `/dashboard/provider`, `/umrah` (when approved) | Manage listings, availability & bookings | `/bookings/[id]` | `/dashboard/provider` | Active |

## 5. Link Learn Routes

| Route | Purpose | Permitted Users | Entry Points | Primary Action | Forward Destinations | Return Destinations | Direct-Entry Fallback / Status |
|---|---|---|---|---|---|---|---|
| `/learn` | Link Learn division homepage | All | Primary nav, Footer, Homepage | Search teachers or open role-aware CTA | `/learn/teachers`, `/dashboard/learn/teacher` (approved), `/learn/apply?returnTo=/learn` (applicant), `/learn/teach` (new) | `/` | Active |
| `/learn/teachers` | Teacher marketplace discovery | All | `/learn`, Customer dashboard | Filter by subject, price, gender, language, sort | `/learn/teachers/[id]?returnTo=...` | `/learn` | URL-synced filters preserved |
| `/learn/teachers/[id]` | Teacher profile & lesson/package booking | All | `/learn/teachers`, `/learn` | Book trial/lesson/package | `/learn/bookings`, `/learn/lessons/[id]` | `returnTo` → `/learn/teachers` → `/learn` | Active |
| `/learn/teach` | Teacher recruitment overview | Non-approved users | `/learn` | Start teacher application | `/learn/apply?returnTo=/learn/teach` | `/learn` | Approved teachers auto-redirect to `/dashboard/learn/teacher` |
| `/learn/apply` | Dedicated 5-step teacher onboarding | Applicants (non-approved) | `/learn`, `/learn/teach`, `/dashboard/provider` | Complete onboarding & mandatory 2FA | `/dashboard/learn/teacher` | `Exit application`: `returnTo` → `/dashboard/provider` → `/learn` | Unsaved draft warning; step validation |
| `/dashboard/learn/teacher` | Teacher workspace | Approved teachers | `/dashboard/provider`, `/learn`, `/learn/teach` | Overview checklist, weekly calendar, bookings, students, profile, offers, packages, Google settings | `/learn/lessons/[id]`, `/learn/teachers/[id]`, `/settings` | `/dashboard/provider` | Active |
| `/dashboard/learn/student` | Student learning workspace | Authenticated | `/dashboard/customer`, `/learn` | Lessons, goals, homework, packages, family profiles | `/learn/bookings`, `/learn/teachers`, `/learn/lessons/[id]` | `/dashboard/customer` | Active |
| `/learn/bookings` | Link Learn lesson bookings list | Authenticated | Student workspace, `/learn/teachers/[id]` | View & enter classroom | `/learn/lessons/[id]?returnTo=/learn/bookings` | `/dashboard/learn/student` | Active |
| `/learn/lessons/[id]` | Live lesson classroom & Meet link | Lesson participants | `/learn/bookings`, Teacher/Student workspaces, notifications | Join Meet, check in, complete, dispute | `/learn/bookings`, `/messages` | `returnTo` → `/learn/bookings` → `/dashboard/learn/student` | Active |
| `/learn/payments/success` | Legacy/contribution return confirmation | Authenticated | Stripe redirect | Confirm & continue | `/learn/bookings` | `/learn` | Active |
| `/learn/payments/cancel` | Cancelled payment return | Authenticated | Stripe redirect | Retry or return | `/learn/bookings` | `/learn` | Active |

## 6. Link Requests Routes

| Route | Purpose | Permitted Users | Entry Points | Primary Action | Forward Destinations | Return Destinations | Direct-Entry Fallback / Status |
|---|---|---|---|---|---|---|---|
| `/requests` | Link Requests homepage & service discovery | All | Primary nav, Footer, Homepage | Search/filter services, place fixed order, request quote | `/requests/services/[id]?returnTo=...`, `/requests/providers/[id]?returnTo=...`, `/requests/orders/[id]`, `/requests/apply?returnTo=/requests` (or `/dashboard/requests/provider` if approved) | `/` | URL-synced `category` & `q` |
| `/requests/services/[id]` | Professional service detail | All | `/requests`, `/requests/providers/[id]` | Order package or request custom quote | `/requests/orders/[id]`, `/requests/providers/[id]?returnTo=/requests/services/[id]` | `returnTo` → `/requests` | Active |
| `/requests/providers/[id]` | Professional public profile | All | `/requests`, `/requests/services/[id]` | View offerings & request quote | `/requests/services/[id]?returnTo=/requests/providers/[id]` | `returnTo` → `/requests` | Active |
| `/requests/orders/[id]` | Project workspace & deliverables | Order participants | `/requests`, `/dashboard/requests/provider`, notifications | Milestones, deliverables, revisions, approval, review | `/support-us`, `/disputes` | `returnTo` → `/dashboard/requests/provider` (provider) or `/requests` (customer) | Active |
| `/requests/apply` | Dedicated 6-step Link Requests application | Applicants (non-approved) | `/requests`, `/dashboard/provider`, `/become-provider` | Complete 6-step application (`Previous` / `Continue`) | `/dashboard/requests/provider` | `Exit application`: `returnTo` → `/dashboard/provider` → `/requests` | Unsaved draft warning; step validation |
| `/dashboard/requests/provider` | Link Requests provider workspace | Approved Requests providers | `/dashboard/provider`, `/requests` (when approved) | Manage listings, quotes & project orders | `/requests/orders/[id]` | `/dashboard/provider` | Active |

## 7. Private Staff Portal & Legacy Disabled Routes

| Route | Purpose | Permitted Users | Entry Points | Primary Action | Forward Destinations | Return Destinations | Direct-Entry Fallback / Status |
|---|---|---|---|---|---|---|---|
| `/staff-portal` | Private operations & safeguarding console | Staff/Admin with mandatory 2FA | `/dashboard` (staff), direct URL | Review applications, disputes, contributions, withdrawals, settings, audit | Internal sidebar queues | Internal queue tabs (`Sign out` → `/`) | Isolated from customer/provider nav |
| `/admin` | Legacy public admin route | None | Direct URL | `notFound()` (404) | None | None | Intentionally disabled |
| `/admin/panel` | Legacy public admin panel route | None | Direct URL | `notFound()` (404) | None | None | Intentionally disabled |
