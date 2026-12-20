# Working in this repository

Product owner: Lawrence. He reviews each milestone before the next starts.

- Read `docs/architecture.md`, `docs/security-model.md` and `docs/decisions/`
  before changing structure, schema or access rules.
- Implement only the current milestone. Do not start MarketMind or StoryCraft
  AI until VentureLab's foundation is proven.
- Explain significant architectural changes (proposal, why, alternatives,
  trade-offs, implications) and record accepted ones in `docs/decisions/`.
  Do not silently change the product vision.
- Shared code (`python/`, `packages/`) never imports a product; products never
  import each other. Product agents and workflows stay in their product.
- Every table: explicit grants, RLS enabled, pgTAP tests for its permissions.
  Product APIs query only through `Database.as_user()`; never the service role.
- Label simulated features as simulated. Never invent credentials or present
  unbuilt features as working.
- Before declaring a milestone done: lint, types and all tests pass, and the
  report lists what works, what was tested, limitations and next steps.

Commands: `uv sync`, `supabase start`, `supabase test db`,
`scripts/test-python.sh`, `uv run ruff check .`, `uv run mypy python/platform_core/src apps/venturelab-api/src`,
`pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm --filter venturelab-web build`,
`scripts/generate-api-types.sh` (after changing API models).
