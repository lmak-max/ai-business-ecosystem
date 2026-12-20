# Development environment

## Tools

| Tool | Version | Used for |
| --- | --- | --- |
| Docker | recent | Local Supabase (database, auth) |
| Supabase CLI | 3.x | Local stack, migrations, database tests |
| Python | 3.12 or later | APIs |
| uv | 0.11 or later | Python dependencies and workspace |
| Node.js and pnpm | 22 LTS, pnpm 10 | Web apps |

## First run

```bash
uv sync                      # Python dependencies for every package
supabase start               # local Supabase; applies supabase/migrations
supabase test db             # database security tests
scripts/test-python.sh       # Python tests, including database tests

cp apps/venturelab-api/.env.example apps/venturelab-api/.env
# set DATABASE_URL=postgresql://venturelab_api:local-dev-only@127.0.0.1:54322/postgres
uv run --package venturelab-api uvicorn venturelab_api.main:create_app --factory --reload
```

Then the web app, in a second terminal:

```bash
pnpm install
cp apps/venturelab-web/.env.example apps/venturelab-web/.env.local
# set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from `supabase status`
pnpm dev:venturelab          # http://localhost:3000
```

Open http://localhost:3000 (not 127.0.0.1: sign-in cookies belong to one host
name). Sign-up emails are caught locally by Mailpit at http://127.0.0.1:54324;
open the confirmation link from there.

Web checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`,
`pnpm --filter venturelab-web build`. After changing the API's models, run
`scripts/generate-api-types.sh` and commit the result; CI checks it.

`scripts/test-python.sh` gives the local `venturelab_api` role the password
`local-dev-only`. That applies to your local database only.

Without Docker, `scripts/db/test-without-docker.sh` runs the migrations and
database tests against a plain PostgreSQL 16+ server with pgTAP installed.

## Environments

| Environment | Supabase project | Region | When |
| --- | --- | --- | --- |
| Local | `supabase start` | your machine | now |
| Development | hosted project, for example `ai-business-ecosystem-dev` | Frankfurt (eu-central-1) | now |
| Production | separate hosted project | Frankfurt (eu-central-1) | before public launch (Milestone 8) |

All products share one Supabase project per environment.

## Setting up the hosted development project

These steps need the project owner's Supabase account. No credentials go in
the repository or in chat.

1. Create a project in Supabase, region **Central EU (Frankfurt)**.
2. Link and push migrations: `supabase link --project-ref <ref>` then
   `supabase db push`.
3. Give the API role a login, in the SQL editor, with a strong generated
   password stored in your password manager:
   `alter role venturelab_api with login password '<generated>';`
4. Project Settings > Data API: expose only `public`. Remove
   `graphql_public` if listed.
5. Authentication > Sign In / Providers: email enabled, confirm email on.
   Authentication > URL Configuration: set the site URL to the web app's URL
   and add the redirect URL `https://<web app host>/auth/callback**`. The
   trailing `**` is needed because the app adds `?next=...` to the link.
6. Project Settings > JWT Keys: make sure asymmetric signing keys are in use
   (the API rejects shared-secret tokens).
7. Put these values in the API's hosting environment (Render, Frankfurt):
   `SUPABASE_URL`, `DATABASE_URL` (transaction pooler, user
   `venturelab_api.<ref>`), `CORS_ALLOWED_ORIGINS`, `APP_ENV=development`.
8. Put these values in the web app's hosting environment (Vercel, function
   region fra1): `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Project Settings > API Keys),
   `NEXT_PUBLIC_SITE_URL` (the web app's URL), `VENTURELAB_API_URL` (the
   API's Render URL).

## Repository rules

- Shared Python code lives in `python/`; it never imports from a product.
- Products never import from each other.
- Every schema change is a new migration in `supabase/migrations/`, with
  pgTAP tests for any new table's permissions.
- Each milestone ships behind a pull request that CI must pass.
