# Architecture

Three independent products (VentureLab, MarketMind, StoryCraft AI) share one
technical platform. Each product has its own web app, API, database schema,
agents and branding. They share identity, organisations, backend plumbing and,
from Milestone 3, the AI runtime.

The full assessment, approved on 2026-12-20, is in the project's
"Ecosystem architecture assessment" document. Decisions are recorded in
[`docs/decisions/`](decisions/).

## Building blocks

| Part | Where | Status |
| --- | --- | --- |
| Shared accounts and organisations | `supabase/migrations/*_platform_accounts.sql` | Milestone 1 |
| VentureLab data | `venturelab` schema, `supabase/migrations/*_venturelab_*.sql` | Milestone 1 |
| Shared Python foundation | `python/platform_core` (settings, auth, database access, errors, logging) | Milestone 1 |
| VentureLab API | `apps/venturelab-api` (FastAPI) | Milestone 1 |
| VentureLab web app | `apps/venturelab-web` (Next.js) | next pull request |
| Shared UI and auth helpers | `packages/` (TypeScript) | with the web app |
| Shared AI runtime, job queue, usage tracking | `python/platform_ai` | Milestone 3 |

## Request flow

1. The browser signs in with Supabase Auth and receives an access token.
2. The web app calls the product API with that token.
3. The API verifies the token and runs each query as that user
   ([security model](security-model.md)).
4. Postgres grants and Row Level Security decide what the user can read or change.

## Hosting

| Component | Host | Region |
| --- | --- | --- |
| Database, Auth, Storage | Supabase, one project per environment | Frankfurt (eu-central-1) |
| Product APIs | Render (`render.yaml`) | Frankfurt |
| Web apps | Vercel | functions in Frankfurt (fra1) |

## Roadmap (VentureLab)

1. Technical foundation (in progress)
2. Venture Studio
3. AI infrastructure (simulated agents, queue, usage tracking)
4. Financial Lab
5. Research intelligence
6. AI Venture Board
7. Reports and refinement
8. Launch readiness
