# Changelog

All notable changes to **MelaMitra** (`utsavhaat`) are documented in this file.

## [4.3.0] — Phase 5, 6 & 7: Venue Planner Controls, Devanagari Font & PWA Manifest
### Added
- **Venue Planner (`FloorLayoutView.tsx`)**: Added accessible text + icon availability legend (`Available`, `Assigned`, `Selected` — not color alone) and map zoom controls (`80%`–`130%`).
- **PWA Manifest (`public/manifest.webmanifest`)**: Installable app manifest with MelaMitra icon, warm ivory background, indigo theme color, and quick shortcuts to `/events` and `/dashboard`.
- **Hindi Typography**: Added `Noto Sans Devanagari` font in `index.html` alongside `Plus Jakarta Sans`, `Playfair Display`, and `Cinzel Decorative`.

### Changed
- Aligned `package.json` to `4.3.0`.

## [4.0.0] — Phase 3 & 4: Homepage & Discovery Redesign
### Added
- Prominent immediate search bar directly in the homepage hero routing straight to `/events?q=...`.
- Deep-linked **Explore by Category** cards routing straight to `/events?category=...`.
- Unified `SkeletonGrid`, `EmptyState` (with **Clear all filters** action), and `ErrorState` (with **Try again** retry) inside `EventsExplorer`.

### Changed
- Streamlined homepage to grounded Indian marketplace sections (Hero + Search, Upcoming Exhibitions with `TiltCard`, Categories, and Visitor/Vendor/Organizer journeys — zero fictional testimonials).
- Bumped `package.json` to `4.0.0`.

## [3.3.0] — Phase 1 & 2: Remove Friction & Design System
### Added
- Centralized semantic Tailwind `@theme` tokens (`ivory`, `khadi`, `indigo-ink`, `saffron`, `brass`, `emerald-heritage`, `muted`, `warning`, `border-warm`) in `src/index.css`.
- Reusable UI primitive library (`src/components/ui/index.tsx`): `Button` (`primary`, `secondary`, `tertiary`, `destructive`), `Input`, `Select`, `Badge`, `Card`, `PageHeader`, `Tabs`, `SkeletonCard`, `SkeletonGrid`, `EmptyState`, and `ErrorState`.
- Accessibility foundations: high-contrast `:focus-visible` outlines, `.skip-link` to `#main-content`, `prefers-reduced-motion: reduce`, and `SkeletonGrid` suspense fallback.
- Redesigned Royal Haveli `ShopGateIntro` (brass frame, marigold/jasmine/rani toran, glowing lotus & diya medallion seal, reduced-motion skip).

### Changed
- Homepage (`/`) now opens directly without a compulsory `RoleGateway` wall; role selection lives inside Sign In / Create Account.
- `EventCard` now renders a real accessible `<Link to="/events/:slug">` with lazy-loaded images while preserving the original 3D `TiltCard`.
- Preserved original `brassShimmer` animation on `.text-brass-gradient`.
- Aligned `README.md` public brand references to **MelaMitra**.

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
