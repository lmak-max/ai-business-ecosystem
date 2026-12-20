# Security model

Status: proposed for Milestone 1, awaiting product-owner review.

Access to data is enforced by the database, and checked again by the API. A
bug in one layer must not be enough to expose another organisation's data.

## Layers

| Layer | What it enforces |
| --- | --- |
| Supabase Auth | Who the person is. Email and password with email confirmation. Tokens signed with asymmetric keys. |
| Product API (FastAPI) | Verifies the token (signature against the project JWKS, issuer, audience `authenticated`, role `authenticated`, expiry, not anonymous). Validates input. Runs every query as the user. |
| Postgres grants | Which tables and columns the `authenticated` role may touch at all. Granted explicitly per table and per column; nothing is inherited from defaults. |
| Row Level Security | Which rows the signed-in user may see or change, based on organisation membership and role. Enabled on every table. |
| Triggers | Values the caller must not choose: `created_by`, brief version numbers, task completion time, assignee membership. |

## How the API talks to the database

The API connects as its own role, `venturelab_api`. That role:

- owns nothing and has no privileges on any table or product schema;
- is a member of `authenticated` but does not inherit its rights (`NOINHERIT`).

For each request, `platform_core.db.Database.as_user()` opens a transaction and
runs, in one statement:

```sql
select set_config('role', 'authenticated', true),
       set_config('request.jwt.claims', '<verified claims>', true),
       set_config('request.jwt.claim.sub', '<user id>', true);
```

`auth.uid()` then returns the caller's id and RLS applies to every query. The
settings end with the transaction, so nothing carries over to the next
request on the same pooled connection. If code ever queries outside
`as_user()`, Postgres refuses it, because `venturelab_api` alone can read
nothing. Tests cover all three behaviours.

Why not the Supabase service role key: it bypasses RLS, so a single missing
`where` clause would expose every customer. It is not used by any product API.
Background work in Milestone 3 will get its own narrowly granted role.

Why not supabase-py with the user's token: it would require exposing the
`venturelab` schema through the Data API, which lets any browser holding a
session query those tables directly, skipping the API's validation.

## What the browser can reach

The web apps use Supabase only for sign-in. The Data API exposes only the
`public` schema, which holds account tables with read-mostly grants and RLS.
Product schemas (`venturelab`, later `marketmind`, `storycraft`) are never
exposed. `graphql_public` is not exposed.

## Roles inside an organisation

| Role | Ventures, briefs, tasks | Organisation |
| --- | --- | --- |
| owner | read, create, edit, delete any venture | rename |
| admin | read, create, edit, delete any venture | rename |
| member | read, create, edit; delete only own ventures | none |
| viewer | read only | none |

In Milestone 1 every user has one personal organisation and is its owner.
Creating team organisations, inviting members and changing roles are not
possible for users yet; those arrive with their own policies and tests.

## Product separation

Each product has its own schema. Schemas organise data; they are not the
security boundary. Every product table carries RLS keyed on organisation
membership, and product API roles are granted access only to their own
schema. One product never queries another product's schema. Any exchange
between products will be explicit, user-approved and recorded (Phase 4).

## Briefs are history

`venture_briefs` is append-only for users: no update or delete privilege.
Each save creates a new version, so a past AI assessment can always point at
exactly the text it read.

## Data handling rules

- Logs record request ids, paths, status codes and timings. Never request
  bodies, tokens, prompts or venture content.
- Errors returned to callers use one format and never include database
  messages or stack traces.
- Secrets live in environment variables and hosting dashboards, never in the
  repository. `.env*` files other than `.env.example` are ignored by Git.

## Tests

- `supabase/tests/database/*.test.sql` (pgTAP): isolation between users and
  organisations, viewer and member limits, column-level restrictions,
  append-only briefs, anon access, RLS enabled on every table, API role
  privileges.
- `python/platform_core/tests`: token verification (wrong issuer, audience,
  role, key, algorithm, expiry, anonymous sessions) and the database access
  layer (runs as the user, fails closed, no leakage between requests).
- `apps/venturelab-api/tests`: authentication required, CORS limited to
  configured origins, `/v1/me` returns only the caller's account.

All run in CI on every pull request.
