"use client";

import { Alert, TextField } from "@abe/ui";
import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { initialFormState } from "@/lib/forms";
import { signIn } from "../actions";

export function SignInForm({ next, notice }: { next: string; notice?: string }) {
  const [state, action] = useActionState(signIn, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {notice && state.status === "idle" ? <Alert tone="accent">{notice}</Alert> : null}
      {state.status === "error" && state.message ? <Alert>{state.message}</Alert> : null}
      <input type="hidden" name="next" value={next} />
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
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <div className="-mt-1 text-right">
        <Link href="/forgot-password" className="text-xs text-fg-muted hover:text-fg">
          Forgot your password?
        </Link>
      </div>
      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
