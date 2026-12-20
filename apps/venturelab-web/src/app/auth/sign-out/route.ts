import { getServerSupabase } from "@abe/supabase-auth/server";
import { NextResponse, type NextRequest } from "next/server";

/** POST only, so a link or image on another site can't sign the user out. */
export async function POST(request: NextRequest) {
  const supabase = await getServerSupabase();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/sign-in", request.nextUrl.origin), { status: 303 });
}
