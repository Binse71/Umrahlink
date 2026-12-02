# Master Platform Readiness Checklist (`000-master-platform`)

- [x] Pre-adoption & durable backups verified outside temporary directories with SHA-256 checksums.
- [x] Spec Kit `1.4.8.dev0` (`--integration agy`) installed cleanly in `.specify/` and `.agents/skills/` without overwriting existing files.
- [x] Stitch design system extracted cleanly to `UmrahLink-2.0/design-reference/stitch_umrah_link_marketplace_design_system/`.
- [x] PostgreSQL 16 (`umrahlink-postgres-dev` + `btree_gist 1.7`) running and `91/91` backend tests passing.
- [x] Frontend `npm run lint && npm run build` passing (`32/32` routes).
- [ ] Owner approval of consolidated specifications (`000-master-platform/*`) and secret-safe local Git checkpoint (`T5.5`).
- [ ] Phase 5 student learning workspace (`T5.6`–`T5.7`) and Stitch visual alignment (`T5.8`) complete.
- [ ] Phase 6 Link Requests (`T6.1`–`T6.3`) complete and tested on PostgreSQL 16.
- [ ] Phase 7 Private Staff Portal (`T7.1`–`T7.2`) isolated and verified.
- [ ] Phase 8 WCAG 2.2 AA, EN/AR RTL, security, financial reconciliation, and external gates (`Q01–Q12`) signed off.
