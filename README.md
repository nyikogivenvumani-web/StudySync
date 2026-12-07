# StudySync

StudySync is a responsive study-accountability app for students studying the
same university modules. Students find peers on their modules, join silent
video study rooms, and discuss work in module forums.

**Live app:** [study-sync-orcin-iota.vercel.app](https://study-sync-orcin-iota.vercel.app)
(see [Test logins](#test-logins) to try it without signing up)

The MVP scope and requirements are defined in [the PRD](docs/PRD.md) and
[the implementation plan](docs/Implementation_plan.md). Screen designs, with a
DESIGN file for each screen, are in [docs/designs](docs/designs).

## Screenshots

| Discover study rooms | Silent study room |
| --- | --- |
| ![Discover screen listing open and closed study rooms for the student's modules](docs/screenshots/discover.png) | ![Silent study room with video panel, shared focus timer and shared checklist](docs/screenshots/study-room.png) |
| **Module forum** | **Student profile** |
| ![Module forum with a pinned notice and the post composer](docs/screenshots/forum.png) | ![Profile screen for choosing institution and active modules](docs/screenshots/profile.png) |
| **Admin catalogue** | **Log in** |
| ![Admin console for managing the module catalogue and study rooms](docs/screenshots/admin-catalogue.png) | ![Log-in page with Student and Admin options](docs/screenshots/login.png) |

<p align="center">
  <img src="docs/screenshots/discover-mobile.png" alt="Discover screen on a phone, with bottom navigation" width="280">
  <br><em>The layout is responsive: Discover on a phone.</em>
</p>

Screenshots use demo data. Regenerate them from the production build with
`npm run screenshots --workspace @studysync/web`.

## Design prototype

[Open the StudySync project in Google Stitch](https://stitch.google.com/projects/17823946123067257044).
Access may require a Google account that has been granted permission.

## Features

- **Authentication** with Supabase Auth: sign up with name, surname, email and
  password; on log-in choose **Student** or **Admin**, and the API checks the
  choice against the role stored in `profiles.role`.
- **Profile and modules**: students pick their institution type and university
  modules; both are saved to Supabase.
- **Discover**: find students and live study rooms for your modules.
- **Silent study rooms**: video-only rooms powered by
  [Daily.co](https://www.daily.co). The API creates the room and issues a
  meeting token for each student; microphones start muted so rooms stay silent.
- **Module forums** with clear error and confirmation messages.
- **Admin tools**: create and close rooms, manage the module catalogue, and
  moderate the forum.

## Technology

- React and TypeScript frontend (`apps/web`), deployed on Vercel
- Node.js, Express, and TypeScript API (`apps/api`), deployed on Render
- Supabase PostgreSQL, Auth, and Row-Level Security
- Daily.co for video-only study rooms
- GitHub Actions for linting, typechecking, tests, and builds

## Security

- Row-Level Security is enabled on all 10 application tables, with 25
  policies (see [supabase/migrations](supabase/migrations)).
- The API verifies the Supabase access token on every protected request.
- In production, the API refuses to serve sample data: if Supabase is not
  configured, `/api` requests return `503` instead of falling back to mock
  data. `GET /health` reports whether Supabase is connected.
- The Daily.co API key stays on the server; the browser only receives a
  per-user meeting token.

## Prerequisites

- Node.js 22.13 or later
- npm 10 or later
- A Supabase project (for real data) and a Daily.co account (for video rooms)

## Local development

```sh
npm ci
```

Copy `.env.example` to `.env` and fill in the values:

| Variable | Used by | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | web | URL of the API |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | web | Supabase Auth in the browser |
| `PORT` | api | API port |
| `WEB_ORIGIN` | api | Allowed CORS origins, comma-separated, no trailing slash |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | api | Database access, token checks and role lookups |
| `DAILY_API_KEY` | api | Creating video rooms and meeting tokens |

Apply the database schema and seed data with the Supabase CLI:

```sh
supabase db push
psql "$DATABASE_URL" -f supabase/seed/seed.sql
```

Then start the API and frontend from the repository root:

```sh
npm run dev
```

The frontend is available at `http://localhost:5173`; the API health endpoint
is `http://localhost:3001/health`. Without Supabase credentials, local
development falls back to sample data so the screens can still be explored.

## Test logins

For development and demos only. Create them by running
`supabase/seed/test_users.sql` in the Supabase SQL editor (safe to re-run),
then delete them before real users sign up.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@studysync.test` | `Admin#Test2026` |
| Student (University) | `student@studysync.test` | `Student#Test2026` |
| Student (College) | `student2@studysync.test` | `Student#Test2026` |

On the log-in page choose **Admin** or **Student** to match the account.
Students land on `/discover` (or `/profile` if no modules are selected yet).
Admins land on `/admin/catalogue`.

These are test accounts only. Do not use real personal details or passwords.

## Quality checks

Run the same checks as CI from the repository root:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

End-to-end tests drive the production build in Chromium with Playwright
(`apps/web/e2e`). Supabase Auth and the API are replaced by in-browser fakes,
so no credentials are needed:

```sh
npx playwright install chromium   # first time only, from apps/web
npm run test:e2e
```

Database tests check every Row-Level Security policy with pgTAP
(`supabase/tests/database`). They need Docker and the Supabase CLI:

```sh
npm run db:start
npm run test:db
```

The GitHub Actions workflow runs these checks on every pull request and on
pushes to `main`. Changes are made on feature branches and merged through
pull requests. Never commit credentials or production secrets.
