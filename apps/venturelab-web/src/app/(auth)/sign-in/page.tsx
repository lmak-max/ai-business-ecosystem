import type { Metadata } from "next";
import Link from "next/link";
import { safeNextPath } from "@abe/supabase-auth/redirect";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null, "/dashboard");
  const notice =
    params.error === "link"
      ? "That link has expired or was already used. Sign in, or request a new link."
      : undefined;
  return (
    <>
      <h1 className="text-lg font-semibold">Sign in to VentureLab</h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">Welcome back.</p>
      <SignInForm next={next} notice={notice} />
      <p className="mt-6 text-center text-sm text-fg-muted">
        New to VentureLab?{" "}
        <Link href="/sign-up" className="font-medium text-accent hover:text-accent-hover">
          Create an account
        </Link>
      </p>
    </>
  );
}
