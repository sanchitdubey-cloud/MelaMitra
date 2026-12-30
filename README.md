# MelaMitra · UtsavHaat

MelaMitra helps independent Indian makers find exhibitions, organizers plan stalls and visitors find the same makers again after a fair. The React 19 and TypeScript frontend uses Vite, Tailwind CSS, Framer Motion and Recharts. Express 5 serves the API and built frontend from one process. Data lives in SQLite via Node's built-in `node:sqlite` module.

## Run locally

Use Node 24 and npm. In a fresh checkout, run the following commands from the repository root. Keep any existing local environment file.

```sh
npm ci
cp -n .env.example .env
npm run typecheck
npm test
npm run build
npm start
```

Open [MelaMitra](http://localhost:3001), the [exhibition directory](http://localhost:3001/events) or the [admin console](http://localhost:3001/#admin). For hot reload, run `npm run dev:server` and `npm run dev` in separate terminals. Vite on port 5173 proxies the API to port 3001.

Development seeds demo data by default. Use the local accounts listed in [demo-accounts.txt](demo-accounts.txt) with a disposable database. Set `SEED_DEMO=false` to disable seeding. Setting it to true explicitly enables demo data in any environment. Disabling seeding leaves existing records in place.

## Try one exhibition

1. **Prepare the venue.** Sign in as an organizer, create a private draft and edit its floors. Configure booth sizes, power and availability. Select a booth to change its facilities or swap positions within a floor. Booth changes save immediately. Set new dates before publishing a duplicate.
2. **Review publication.** The default flow permits direct publication. Enable event moderation in admin settings to send new submissions for review. Approve or return a draft from Operations. A future publication time takes effect after approval.
3. **Apply as a maker.** Save a brand story, craft, logo and up to 12 products. Images use HTTPS links. Quick apply uses the saved profile, a powered 10×10 ft space and any floor when compatible inventory exists. Use the full form for different requirements. Reopen the exhibition to see the application decision.
4. **Assign a real stall.** Review the portfolio, power, preferred floor and dimensions. Shortlist, request details, waitlist or approve. An approval claims one compatible booth. If an assignment is revoked, the first eligible waitlisted vendor can receive an offer. The organizer still makes the final assignment.
5. **Visit the fair.** Search by festival, city, product or maker. In the seeded Jaipur exhibition, look for Neela and search the venue guide for A-12. Try the list view, share the event, save it for a reminder or follow the maker. Public routes use `/events/<slug>` and `/makers/<id>`.
6. **Rehearse entry.** Use an exhibition whose dates include today. Book a family pass and admit two people twice. A further admission should fail. The allowance is four across the whole exhibition. Other passes allow one person. Gate staff must have an existing organizer account assigned by the host. Admission needs an online connection. Visitors can save the QR image offline. Use manual code entry if camera scanning is unavailable.
7. **Plan the next edition.** Duplicate the exhibition and select new dates. Published copies can invite up to 100 previous approved exhibitors per batch, skipping existing applicants and invitees. The organizer dashboard compares actual admitted people and shows how many previously approved vendors are approved again. The comparison uses the edition copied, with no inferred links between older independent events.

## Configuration and data

| Setting | Purpose |
| --- | --- |
| `DB_PATH` | Defaults to `./data/melamitra.db`. Use persistent storage for a pilot. Tests use an isolated in-memory database. |
| `APP_BASE_URL` | Set to the public origin without a trailing slash so QR links open the correct host. |
| `PORT` | Defaults to 3001. Update the Vite proxy if changing the development port. |
| `NODE_ENV`, `SEED_DEMO` | Set to `production` and `false` for a live installation. Plan for a separately provisioned administrator on a fresh database. |
| `JWT_SECRET` | Supply a deployment-specific value through the runtime environment. |
| `BREVO_API_KEY`, `MAIL_FROM`, `MAIL_FROM_NAME` | Optional email transport. Leave the API key empty for local in-app notifications only. |

**Before upgrading**, back up the SQLite database and run the upgrade on a copy. Startup creates tables, adds columns, imports booth assignments and migrates checked-in passes. Older exhibitions default to public visibility. Resolve any conflicting legacy assignments in the organizer dashboard and save the layout before accepting new applications for that venue.

The server uses Indian calendar dates for exhibition eligibility and deadlines. One running server process checks scheduled releases every minute and saved-event reminders every 30 minutes. Reminders target the day before the start. With email enabled, regular notifications are queued and checked every five seconds with up to three delivery attempts. Account recovery sends immediately. Revisit job coordination before running multiple server instances.

## Checks and pilot boundaries

`npm test` runs [integration tests](test/marketplace.test.js) against a temporary HTTP server with local fixtures. It covers allocation, legacy data, application status, gate decisions, reminders and reviews, publication, repeat exhibitors and simulated mail retries. Run `npm run typecheck` and `npm run build` separately.

Before opening a venue, test QR scanning on the actual staff phones, try a venue with coordinates and verify email delivery with a test sender. Nearby search uses an approximate 50 km radius. Hindi labels cover discovery and venue navigation, with English still used in the dashboards. Payments are outside this work.
