import { updateSession } from "@abe/supabase-auth/proxy";
import type { NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  return updateSession(request, {
    protectedPrefixes: ["/dashboard", "/ventures", "/studio", "/settings", "/reset-password"],
    guestOnlyPrefixes: ["/sign-in", "/sign-up", "/forgot-password"],
    signInPath: "/sign-in",
    homePath: "/dashboard",
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
