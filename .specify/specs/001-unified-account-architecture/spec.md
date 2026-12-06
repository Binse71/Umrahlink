# Feature Specification: Unified Account & Multi-Division Provider Architecture (Phase 10.2A)

**Status:** Owner-Approved | **Supersedes:** Mutually exclusive `CUSTOMER` vs `PROVIDER` account restrictions

## 1. Overview
Umrah Link operates as one interconnected marketplace with one account, one email, one password, and one authentication system. Every standard account has customer capabilities by default and may independently apply for and operate provider capabilities across `UMRAH`, `LEARN`, and `REQUESTS` via `core.ProviderMembership`.

## 2. Functional Requirements
- **FR-102A-01 (Unified Account):** Every non-staff user can browse, book Umrah services, book Link Learn lessons/packages, and purchase Link Requests services without creating a second account.
- **FR-102A-02 (Independent Division Memberships):** `UMRAH`, `LEARN`, and `REQUESTS` maintain independent statuses (`NOT_APPLIED`, `DRAFT`, `PENDING`, `UNDER_REVIEW`, `INFO_REQUIRED`, `APPROVED`, `REJECTED`, `SUSPENDED`). Approval in one division never unlocks another.
- **FR-102A-03 (Workspace Mode Switcher):** `active_workspace_mode` (`CUSTOMER` | `PROVIDER`) persists the user's preferred workspace without granting any permissions, accessible via the global avatar menu and mobile navigation.
- **FR-102A-04 (Unified Registration & Onboarding):** Single standard registration experience (`POST /api/auth/register/`) and unified sign-in portal with compatible `/signup/customer` and `/signup/provider` routes, plus direct independent division applications (`/become-provider`, `/learn/apply`, `/requests/apply`) reusing identity/documents (`PrivateDocument`).
- **FR-102A-05 (Self-Transaction Prevention):** Backend enforces `customer_id != provider_user_id` on Umrah bookings, Learn bookings/packages, Requests orders/quotations, and reviews across all three divisions.
- **FR-102A-06 (Safe Reversible Migration):** Existing customers and providers retain all primary keys, passwords, bookings, orders, ledger entries, payouts, and verification records.
- **FR-102A-07 (Unified Customer & Provider Workspaces, Finances & Settings):** Dedicated Customer workspace (`/dashboard/customer`), unified Provider workspace (`/dashboard/provider` with Overview, Finances, Activity, and 3 division cards), division-specific workspaces (`/dashboard/provider/manage`, `/dashboard/learn/teacher`, `/dashboard/requests/provider`), shared Financial overview (`/finances` & Provider Finances tab), and shared Account Settings (`/settings`) all backed by real authenticated records.
- **FR-102A-08 (Dedicated Division Onboarding & Service-Specific Umrah Eligibility):** Dedicated onboarding routes `/umrah/apply` (5-step with service-specific `UMRAH_BADAL`, `ZIYARAH_GUIDE`, `UMRAH_ASSISTANT` eligibility), `/learn/apply` (5-step with mandatory gender), and `/requests/apply` (Individual/Business with 4 categories).
- **FR-102A-09 (4-Method International Payout Architecture):** Supports `STRIPE_CONNECT` (Stripe-managed, gated by `STRIPE_CONNECT_ENABLED`), unified manual `BANK_TRANSFER` (preserving legacy `SAUDI_BANK`/`INTL_BANK` compatibility, dynamically rendering country-specific banking fields via `COUNTRY_BANK_SCHEMAS`), manual `MPESA` (Kenya `+254` active), and manual `USDT` (`TRC20`/`ERC20`, requiring explicit `payout_country` without `SA` fallback). Country-level availability (`Bank transfer`, `M-Pesa`, `USDT`) is admin-configurable in `/staff-portal` via `PayoutCountryConfig`, and staff `MARK_PAID` records external transfer provider, amount, currency, FX rate, and transfer fee without deducting fees from provider earnings.
- **FR-102A-10 (Shared Gender Selector Component):** Reusable `GenderSelector` (`Select gender` → `Male` / `Female`, no default selection or `Prefer not to say`) matching `CountrySelector` design tokens across `/learn/apply` and `/umrah/apply`.

## 3. Acceptance Criteria
1. Single standard account registers and purchases across Umrah, Learn, and Requests.
2. Same account applies independently to Umrah, Learn, and Requests; staff approves one division without unlocking others.
3. Account switches between Customer and Provider workspaces without signing out.
4. Unapproved/suspended memberships cannot publish or accept restricted work.
5. Self-booking, self-purchasing, and self-reviewing return `400`/`403`.
6. Existing customers gain provider application capability; existing providers gain customer purchasing capability; all historical records remain intact.
7. Mandatory teacher & staff 2FA and private staff portal isolation remain enforced.
8. Google Calendar OAuth remains functional for approved Learn teachers regardless of legacy `role`.
