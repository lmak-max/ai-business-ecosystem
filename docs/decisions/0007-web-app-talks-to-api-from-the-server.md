# 0007: The web app calls the API from its server, and pages render per request

Date: 2026-12-20. Status: proposed, awaiting product-owner review.

## Decision

- The VentureLab web app reads and changes venture data only through the
  VentureLab API, and only from its own server: Server Components for reads,
  Server Actions for changes. The browser never calls the API directly and the
  API URL is not public (`VENTURELAB_API_URL`, no `NEXT_PUBLIC_` prefix).
- The browser talks to Supabase only to sign in, sign up and reset passwords,
  with the publishable key. Sessions live in cookies managed by `@supabase/ssr`.
- TypeScript types for the API are generated from the API's OpenAPI schema
  (`scripts/generate-api-types.sh`). CI fails if they are stale.
- Every page renders per request. Next.js Cache Components and partial
  prerendering stay off for now.

## Why

- One path to the data keeps authorisation in one place: the API and the
  database. Hiding a button in the UI is never the check.
- Server-side calls keep the access token and API address out of browser
  JavaScript, and avoid CORS for the web app.
- Generated types mean a change to the API's models shows up as a type error
  in the web app instead of a runtime bug.
- Every VentureLab page depends on who is signed in, so there is nothing to
  cache yet. Turning caching on later is a local change; turning it on early
  risks one user's data being served to another.

## Alternatives considered

- Browser calls the API directly: more moving parts (CORS, token refresh in
  the browser) for no gain at this stage. Still possible later for live
  features such as agent progress in Milestone 3.
- Web app reads Supabase directly: would expose the `venturelab` schema to the
  Data API, which decision 0004 rules out.

## Trade-offs

Every page view costs a round trip from Vercel to the API (both in Frankfurt).
If that becomes slow, the first step is caching per-user reads, not moving
calls to the browser.
