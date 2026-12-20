# 0004: APIs query Postgres as the signed-in user through a no-privilege role

Date: 2026-12-20. Status: accepted by the product owner (merged with the foundation pull request).

## Decision

Each product API connects to Postgres with its own role (`venturelab_api`)
that has no privileges and does not inherit any. Per request, inside one
transaction, it switches to `authenticated` and sets the verified JWT claims,
so Row Level Security applies. See [security model](../security-model.md).

The Supabase service role key is not used by product APIs. Product schemas are
not exposed through the Supabase Data API.

## Alternatives considered

| Option | Why not |
| --- | --- |
| supabase-py with the user's token (earlier Milestone 1 plan) | Needs the product schema exposed through the Data API, so browsers could query it directly and skip the API's validation. |
| Connect as `postgres` or use the service role key | Bypasses RLS; one missing filter exposes every customer. |
| Connect as `venturelab_api` with inherited privileges | Forgetting to switch roles would still return data instead of failing. |

## Consequences

- The API needs a Postgres connection string (transaction pooler) and a
  password for `venturelab_api` per environment, set by the project owner.
- Queries are plain SQL through psycopg. An ORM is not needed for now.
- Background jobs (Milestone 3) get a separate role with narrow grants.
