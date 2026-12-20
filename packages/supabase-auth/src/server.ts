import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { readPublicConfig, requirePublicConfig } from "./config";

export { readPublicConfig, MissingSupabaseConfigError } from "./config";

/** Supabase client for Server Components, Server Actions and Route Handlers. */
export async function getServerSupabase(): Promise<SupabaseClient> {
  const { url, publishableKey } = requirePublicConfig();
  const cookieStore = await cookies();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session cookie on every request instead.
        }
      },
    },
  });
}

export interface SessionUser {
  id: string;
  email: string | null;
}

/**
 * The signed-in user, verified: getClaims() checks the token's signature
 * against the project's published keys. Returns null when signed out or
 * when Supabase is not configured.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!readPublicConfig()) return null;
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;
  return { id: data.claims.sub, email };
}

/**
 * The access token to forward to a product API. The API verifies it again
 * itself, so this read does not need to be trusted on its own.
 */
export async function getAccessToken(): Promise<string | null> {
  if (!readPublicConfig()) return null;
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
