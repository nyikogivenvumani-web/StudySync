# StudySync

StudySync is a responsive study-accountability app for students studying the
same university modules. Students find peers on their modules, join silent
video study rooms, and discuss work in module forums.

**Live app:** [study-sync-orcin-iota.vercel.app](https://study-sync-orcin-iota.vercel.app)

The MVP scope and requirements are defined in [the PRD](docs/PRD.md) and
[the implementation plan](docs/Implementation_plan.md). Screen designs, with a
DESIGN file for each screen, are in [docs/designs](docs/designs).

## Features

- **Authentication** with Supabase Auth (email sign-up and sign-in).
- **Profile and modules**: students pick their university modules; the
  profile and module choices are saved to Supabase.
- **Discover**: find students and live study rooms for your modules.
- **Silent study rooms**: video-only rooms powered by
  [Daily.co](https://www.daily.co). The API creates the room and issues a
  meeting token for each student; microphones start muted so rooms stay silent.
- **Module forums** with clear error and confirmation messages.
- **Admin tools**: module catalogue management and forum moderation.

## Technology

- React and TypeScript frontend (`apps/web`), deployed on Vercel
- Node.js, Express, and TypeScript API (`apps/api`), deployed on Render
- Supabase PostgreSQL, Auth, and Row-Level Security
- Daily.co for video-only study rooms
- GitHub Actions for linting, typechecking, tests, and builds

## Security

- Row-Level Security is enabled on all 11 application tables, with 25
  policies (see [supabase/migrations](supabase/migrations)).
- The API verifies the Supabase access token on every protected request.
- In production, the API refuses to serve sample data: if Supabase is
  not configured, requests fail instead of falling back to mock users.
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
| `PORT`, `WEB_ORIGIN` | api | API port and allowed CORS origin |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | api | Database access and token checks |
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

## Quality checks

Run the same checks as CI from the repository root:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The GitHub Actions workflow runs these checks on every pull request and on
pushes to `main`. Changes are made on feature branches and merged through
pull requests. Never commit credentials or production secrets.
