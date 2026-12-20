import "server-only";

import { getAccessToken } from "@abe/supabase-auth/server";
import createClient from "openapi-fetch";
import { notFound, redirect } from "next/navigation";
import { apiBaseUrl } from "@/lib/env";
import type { paths } from "./schema";

export type * from "./types";

/** An error from the VentureLab API, safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; fields?: { field: string; message: string }[] };
}

/** A typed client for the VentureLab API, authenticated as the signed-in user. */
export async function apiClient() {
  const token = await getAccessToken();
  if (!token) redirect("/sign-in");
  return createClient<paths>({
    baseUrl: apiBaseUrl(),
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

/**
 * Unwrap an API result. Signed-out sessions go to sign-in, missing or hidden
 * records show the 404 page, and other errors become an ApiError.
 */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  const { response } = result;
  if (response.ok) return result.data as T;
  if (response.status === 401) redirect("/sign-in");
  if (response.status === 404) notFound();
  const body = (result.error ?? {}) as ErrorBody;
  const fields = Object.fromEntries(
    (body.error?.fields ?? []).map((f) => [f.field, f.message] as const),
  );
  throw new ApiError(
    response.status,
    body.error?.code ?? "unknown_error",
    body.error?.message ?? "Something went wrong. Please try again.",
    fields,
  );
}
