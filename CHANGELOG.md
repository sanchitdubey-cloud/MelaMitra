# Changelog

All notable changes to **MelaMitra** (`utsavhaat`) are documented in this file.

## [3.2.0] — Phase 0: Security & Stability
### Added
- Strict query parameter validation and upper pagination bounds (`MAX_PAGE = 1000`, `MAX_LIMIT = 24`, `MAX_QUERY_LEN = 120`).
- ISO date (`YYYY-MM-DD`) and geographic coordinate (`lat -90..90`, `lng -180..180`) validation on `GET /api/v1/events`.
- Regression test suite (`test/validation.test.js`) covering pagination bounds, date/coordinate validators, positive IDs, CSV formula escaping, and layout parsing.
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `npm run typecheck`, `npm test`, and `npm run build` on every push to `main` and every pull request.

### Changed
- Aligned `package.json` version to `3.2.0` and updated description to public brand **MelaMitra**.

## [3.1.0] — Architecture & Modularization
- Modularized backend routes (`server/routes/*`, `server/auth.js`, `server/utils.js`).
- Split frontend dashboards, events explorer, and admin console into focused components.
- Integrated React Router and tightened TypeScript configuration.

## [2.0.0] — Audit Gap Fixes & Core Journeys
- Multi-role `UNIQUE(email, role)` accounts with automatic migrations.
- Separate Admin Console (`/#admin`), host-organizer QR verification, multi-floor layouts, and state-aware stall permissions.
