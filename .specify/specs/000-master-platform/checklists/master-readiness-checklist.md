# Master Platform Readiness Checklist (`000-master-platform`)

- [x] Pre-adoption & durable backups verified outside temporary directories with SHA-256 checksums.
- [x] Spec Kit `1.4.8.dev0` (`--integration agy`) installed cleanly in `.specify/` and `.agents/skills/` without overwriting existing files.
- [x] Stitch design system extracted cleanly to `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/`.
- [x] PostgreSQL 16 (`umrahlink-postgres-dev` + `btree_gist 1.7`) running and `91/91` backend tests passing.
- [x] Frontend `npm run lint && npm run build` passing (`32/32` routes).
- [x] Owner approval of consolidated specifications (`000-master-platform/*`) and secret-safe local Git checkpoint (`T5.5` — commit `d561afb`).
- [x] Phase 5 student learning workspace (`T5.6`–`T5.7`), `Inter` + `IBM Plex Sans Arabic` (`T5.8`), and Umrah gateway refund audit (`T5.9`) complete.
- [x] Phase 6 Link Requests (`T6.1`–`T6.3`) complete and tested on PostgreSQL 16 + Playwright EN/AR RTL.
- [x] Phase 7 Private Staff Portal (`T7.1`–`T7.2`) isolated (`/staff-portal`, `/admin` -> 404) and verified (`IsStaffWithVerified2FA`).
- [x] Phase 8 local verification: `96/96` PG16 tests passing, `npm run lint && npm run build` (`36/36` routes), Playwright browser QA clean.
- [x] Phase 9 Final Acceptance & Link Requests 9.8.1 visual perfection: `108/108` PG16 tests passing, `npm run lint && npm run build` passing, authenticated Customer/Provider/Staff E2E + 6-viewport EN/AR RTL Playwright verified.
- [ ] External gates (`Q01–Q12`) & owner production deployment sign-off (intentionally blocked; no live deployment).
