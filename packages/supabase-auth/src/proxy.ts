import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readPublicConfig } from "./config";

export interface SessionProxyOptions {
  /** Paths (prefixes) that need a signed-in user. */
  protectedPrefixes: readonly string[];
  /** Paths a signed-in user should skip, such as the sign-in page. */
  guestOnlyPrefixes: readonly string[];
  signInPath: string;
  homePath: string;
}

function matches(pathname: string, prefixes: readonly string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Refreshes the Supabase session cookie on every request and redirects
 * between public and protected pages. This is a convenience for navigation,
 * not the security boundary: pages check the user again, and the product API
 * verifies every request.
 */
export async function updateSession(request: NextRequest, options: SessionProxyOptions) {
  const config = readPublicConfig();
  let response = NextResponse.next({ request });
  if (!config) return response; // not configured: pages show setup instructions

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options: cookieOptions } of cookiesToSet) {
          response.cookies.set(name, value, cookieOptions);
        }
      },
    },
  });

  // Do not run other code between createServerClient and getClaims.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    if (path === options.signInPath) url.searchParams.set("next", pathname + search);
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  if (!signedIn && matches(pathname, options.protectedPrefixes)) {
    return redirectTo(options.signInPath);
  }
  if (signedIn && matches(pathname, options.guestOnlyPrefixes)) {
    return redirectTo(options.homePath);
  }
  return response;
}
