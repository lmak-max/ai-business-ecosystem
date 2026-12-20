# @abe/ui

Shared, accessible React components for every product's web app.

Components use semantic colour names only (`bg-surface`, `text-fg`,
`bg-accent`, ...). Each app defines what those names mean in its own
Tailwind `@theme`, so products share behaviour but not looks. The token
contract is listed in `src/theme.ts`.

Apps must add this package to Tailwind's sources, for example
`@source "../../../../packages/ui/src";` in their global CSS.
