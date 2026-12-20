export interface SupabasePublicConfig {
  url: string;
  /** The publishable (client) key. Safe in the browser; RLS and the API protect data. */
  publishableKey: string;
}

/** Reads the public Supabase settings. Returns null when they are not set. */
export function readPublicConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export class MissingSupabaseConfigError extends Error {
  constructor() {
    super(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
    this.name = "MissingSupabaseConfigError";
  }
}

export function requirePublicConfig(): SupabasePublicConfig {
  const config = readPublicConfig();
  if (!config) throw new MissingSupabaseConfigError();
  return config;
}
