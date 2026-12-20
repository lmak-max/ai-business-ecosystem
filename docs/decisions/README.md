# Decision records

One short file per significant architectural decision: what was decided, why,
and what it rules out. A decision is changed by adding a new record that
supersedes the old one, not by editing history.

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-monorepo-layout.md) | One monorepo, TypeScript and Python shared code kept apart | Accepted |
| [0002](0002-shared-supabase-per-environment.md) | One Supabase project per environment, one schema per product | Accepted |
| [0003](0003-organisations-from-day-one.md) | Organisations from day one with a personal workspace | Accepted |
| [0004](0004-api-database-access-as-user.md) | APIs query Postgres as the signed-in user through a no-privilege role | Accepted |
| [0005](0005-region-frankfurt.md) | Host in Frankfurt | Accepted |
| [0006](0006-api-per-product.md) | One API deployment per product on a shared Python library | Accepted |
| [0007](0007-web-app-talks-to-api-from-the-server.md) | Web app calls the API from its server; pages render per request | Proposed |
