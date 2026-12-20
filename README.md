# AI Business Ecosystem

Three independent AI-powered SaaS products on shared infrastructure:

| Product | Purpose | Status |
| --- | --- | --- |
| **VentureLab** | Business incubation and venture intelligence. *Build smarter. Launch stronger.* | Milestone 1: technical foundation |
| **MarketMind** | Marketing intelligence and strategy | Planned (Phase 2) |
| **StoryCraft AI** | Advertising, storytelling and creative production | Planned (Phase 3) |

Each product has its own web app, API, database schema, agents and branding.
They share sign-in, organisations, backend plumbing and, later, the AI runtime.

## What works today

- Shared accounts: sign-up creates a profile and a personal workspace.
- VentureLab database: ventures, versioned briefs and tasks, with Row Level
  Security and explicit permissions.
- VentureLab API: token verification, database access as the signed-in user,
  health checks and `GET /v1/me`.
- Automated tests for all of the above, run in CI.

Not built yet: the web app, venture screens, any AI features. Nothing is
deployed.

## Repository layout

```
apps/
  venturelab-api/        FastAPI app for VentureLab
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

Coming with the web app: `apps/venturelab-web` (Next.js) and `packages/`
(shared TypeScript UI and auth helpers).

## Quick start

Requires Docker, the Supabase CLI, Python 3.12+ and uv. Details in
[docs/development.md](docs/development.md).

```bash
uv sync
supabase start
supabase test db
scripts/test-python.sh
```

## Credentials you provide

None are committed. For the hosted development environment you will set:

| Variable | Where | From |
| --- | --- | --- |
| `SUPABASE_URL` | API host | Supabase project settings |
| `DATABASE_URL` | API host | Supabase pooler URL, user `venturelab_api`, password you generate |
| `CORS_ALLOWED_ORIGINS` | API host | the web app's URL |

OpenAI keys are not needed until Milestone 3.
