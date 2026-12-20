"use client";

import { Alert, TextField } from "@abe/ui";
import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { initialFormState } from "@/lib/forms";
import { requestPasswordReset } from "../actions";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState(requestPasswordReset, initialFormState);
  return (
    <>
      <h1 className="text-lg font-semibold">Reset your password</h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">We&rsquo;ll email you a link to choose a new one.</p>
      {state.status === "success" ? (
        <Alert tone="success">{state.message}</Alert>
      ) : (
        <form action={action} className="flex flex-col gap-4" noValidate>
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.values?.email}
            error={state.fieldErrors?.email}
          />
          <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-fg-muted">
        <Link href="/sign-in" className="font-medium text-accent hover:text-accent-hover">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
