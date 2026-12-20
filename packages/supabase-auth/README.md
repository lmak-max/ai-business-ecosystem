# @abe/supabase-auth

Supabase Auth helpers shared by the product web apps (Next.js App Router):
browser and server clients, a verified `getSessionUser()`, the proxy that
refreshes session cookies, and `safeNextPath()` against open redirects.

Web apps use Supabase for sign-in only. Product data goes through each
product's API, which verifies the access token itself.
