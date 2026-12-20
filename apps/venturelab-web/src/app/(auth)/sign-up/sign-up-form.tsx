"use client";

import { Alert, TextField } from "@abe/ui";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { initialFormState } from "@/lib/forms";
import { signUp } from "../actions";

export function SignUpForm() {
  const [state, action] = useActionState(signUp, initialFormState);
  if (state.status === "success") {
    return <Alert tone="success" title="Check your email">{state.message}</Alert>;
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.status === "error" && state.message ? <Alert>{state.message}</Alert> : null}
      <TextField
        label="Full name"
        name="full_name"
        autoComplete="name"
        maxLength={200}
        defaultValue={state.values?.full_name}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        hint="At least 10 characters."
        error={state.fieldErrors?.password}
      />
      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
    </form>
  );
}
