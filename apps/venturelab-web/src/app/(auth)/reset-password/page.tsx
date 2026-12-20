"use client";

import { Alert, TextField } from "@abe/ui";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { initialFormState } from "@/lib/forms";
import { updatePassword } from "../actions";

export default function ResetPasswordPage() {
  const [state, action] = useActionState(updatePassword, initialFormState);
  return (
    <>
      <h1 className="text-lg font-semibold">Choose a new password</h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">You&rsquo;ll stay signed in afterwards.</p>
      <form action={action} className="flex flex-col gap-4" noValidate>
        {state.status === "error" && state.message ? <Alert>{state.message}</Alert> : null}
        <TextField
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          hint="At least 10 characters."
          error={state.fieldErrors?.password}
        />
        <TextField
          label="Confirm new password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          error={state.fieldErrors?.confirm}
        />
        <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>
      </form>
    </>
  );
}
