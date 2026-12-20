"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requirePublicConfig } from "./config";

let client: SupabaseClient | undefined;

/** Supabase client for Client Components. Used for auth only. */
export function getBrowserSupabase(): SupabaseClient {
  if (!client) {
    const { url, publishableKey } = requirePublicConfig();
    client = createBrowserClient(url, publishableKey);
  }
  return client;
}
