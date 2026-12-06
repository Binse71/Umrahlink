# Phase 10.2A Plan & Tasks: Unified Account & Multi-Division Provider Architecture

## Architecture Plan
1. **Database & Models:** Add `User.active_workspace_mode` (`CUSTOMER`/`PROVIDER`) + capability helpers (`has_customer_capability`, `has_provider_membership`, `is_staff_account`). Add reversible data migration `accounts/0004_unified_account_workspace.py`.
2. **Permissions & Self-Transaction Guards:** Update `core.permissions` (`IsProviderAccount`, `IsApprovedTeacherWith2FA`), `bookings.permissions`, `marketplace.permissions`, `payouts.permissions`; enforce `customer_id != provider_user_id` across `bookings`, `marketplace` reviews, `learn`, and `requests_div`; enforce `SUSPENDED` membership checks.
3. **Auth & Unified APIs:** Add `PATCH /api/auth/workspace-mode/`, `POST /api/auth/register/`, `POST /api/v2/provider/apply/`, `GET /api/v2/account/customer-overview/`, `GET /api/v2/account/provider-overview/`, and enrich `UserSerializer` with `active_workspace_mode` + `capabilities`.
4. **Frontend:** Add `Customer / Provider` mode switcher in `AppTopNav.tsx`, unified registration in `AuthPortal.tsx`, central `/become-provider` page, and capability/ownership-based guards across dashboards, bookings, and requests.
5. **Verification:** `111+` PG16 tests + new Phase 10.2A test suite + isolated PostgreSQL 17 Docker test run + `npm run lint && npm run build` + authenticated Playwright E2E across all 3 divisions.
