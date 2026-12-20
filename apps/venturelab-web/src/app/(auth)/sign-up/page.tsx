import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-lg font-semibold">Create your VentureLab account</h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">
        Your ventures are private to your workspace.
      </p>
      <SignUpForm />
      <p className="mt-6 text-center text-sm text-fg-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-accent hover:text-accent-hover">
          Sign in
        </Link>
      </p>
    </>
  );
}
