# AI Business Ecosystem

Three independent AI-powered SaaS products on shared infrastructure:

| Product | Purpose | Status |
| --- | --- | --- |
| **VentureLab** | Business incubation and venture intelligence. *Build smarter. Launch stronger.* | Milestone 1: foundation, web app and venture management |
| **MarketMind** | Marketing intelligence and strategy | Planned (Phase 2) |
| **StoryCraft AI** | Advertising, storytelling and creative production | Planned (Phase 3) |

Each product has its own web app, API, database schema, agents and branding.
They share sign-in, organisations, backend plumbing and, later, the AI runtime.

## What works today

- Shared accounts: sign-up creates a profile and a personal workspace.
- VentureLab database: ventures, versioned briefs and tasks, with Row Level
  Security and explicit permissions.
- VentureLab API: token verification, database access as the signed-in user,
  health checks, `GET /v1/me`, ventures, brief versions, tasks and the
  dashboard summary.
- VentureLab web app: sign-up with email confirmation, sign-in, password
  reset, sign-out; dashboard; My Ventures with search and filters; create,
  edit and delete ventures; a venture workspace with the brief (every save
  kept as a version), tasks and history; Venture Studio and Settings pages.
- Automated tests for all of the above, run in CI.

Not built yet: any AI features, research, financial modelling or reports.
Pages for those show as "coming later" with their milestone. Nothing is
deployed.

## Repository layout

```
apps/
  venturelab-api/        FastAPI app for VentureLab
  venturelab-web/        Next.js web app for VentureLab
packages/
  ui/                    shared React components and theme
  supabase-auth/         shared sign-in session helpers for Next.js
python/
  platform_core/         shared backend: settings, auth, database access, errors, logging
supabase/
  migrations/            shared account tables, then one schema per product
  tests/database/        pgTAP security tests
  config.jsonc           local Supabase configuration
scripts/                 test helpers
docs/
  architecture.md        how the pieces fit
  security-model.md      how access is enforced
  development.md         setting up local and hosted environments
  decisions/             architectural decision records
render.yaml              API hosting blueprint (Frankfurt)
```

## Quick start

Requires Docker, the Supabase CLI, Python 3.12+, uv, Node.js 22 and pnpm 10.
Details, including running the web app, in
[docs/development.md](docs/development.md).

```bash
uv sync
supabase start
supabase test db
scripts/test-python.sh
pnpm install && pnpm lint && pnpm typecheck && pnpm test
```

## Credentials you provide

None are committed. For the hosted development environment you will set:

| Variable | Where | From |
| --- | --- | --- |
| `SUPABASE_URL` | API host | Supabase project settings |
| `DATABASE_URL` | API host | Supabase pooler URL, user `venturelab_api`, password you generate |
| `CORS_ALLOWED_ORIGINS` | API host | the web app's URL |
| `NEXT_PUBLIC_SUPABASE_URL` | web host | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | web host | Supabase publishable key (public by design) |
| `NEXT_PUBLIC_SITE_URL` | web host | the web app's URL |
| `VENTURELAB_API_URL` | web host | the API's URL |

OpenAI keys are not needed until Milestone 3.
