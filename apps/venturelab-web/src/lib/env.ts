import "server-only";

import { readPublicConfig } from "@abe/supabase-auth/server";

/** What is missing from the configuration, for the setup notice. Empty when ready. */
export function missingConfiguration(): string[] {
  const missing: string[] = [];
  if (!readPublicConfig()) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!process.env.VENTURELAB_API_URL) missing.push("VENTURELAB_API_URL");
  return missing;
}

export function apiBaseUrl(): string {
  const url = process.env.VENTURELAB_API_URL;
  if (!url) throw new Error("VENTURELAB_API_URL is not set");
  return url.replace(/\/$/, "");
}

/** Public URL of this site, used in auth email links. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
