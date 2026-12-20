# 0001: One monorepo, TypeScript and Python shared code kept apart

Date: 2026-12-20. Status: accepted by the product owner.

## Decision

All three products live in one private repository, `ai-business-ecosystem`:

- `apps/<product>-web` (Next.js) and `apps/<product>-api` (FastAPI) per product;
- `packages/` for shared TypeScript (UI components, Supabase auth helpers, config);
- `python/` for shared Python (`platform_core` now, `platform_ai` in Milestone 3);
- `supabase/` for migrations and database tests.

Shared code never imports a product, and products never import each other.
Agent definitions belong to their product; only the runtime is shared.
API types for the web apps are generated from each API's OpenAPI schema
instead of a hand-written shared types package.

Only VentureLab apps exist until VentureLab's foundation is proven.

## Why

One pull request can change schema, API and UI together. Separate language
folders avoid mixing pnpm and Python tooling. The import rule keeps the option
to split products into separate deployments or repositories later.

## Consequences

Two package managers (pnpm, uv). CI must check both. Turborepo or similar is
added only if builds become slow.
