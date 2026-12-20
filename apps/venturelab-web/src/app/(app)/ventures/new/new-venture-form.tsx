"use client";

import { Alert, Card, CardHeader } from "@abe/ui";
import Link from "next/link";
import { useActionState } from "react";
import { BriefFields } from "@/components/brief-fields";
import { SubmitButton } from "@/components/submit-button";
import { VentureDetailsFields } from "@/components/venture-details-fields";
import { initialFormState } from "@/lib/forms";
import { createVenture } from "../actions";

export function NewVentureForm() {
  const [state, action] = useActionState(createVenture, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      {state.status === "error" && state.message ? <Alert>{state.message}</Alert> : null}
      <Card>
        <CardHeader title="The venture" description="The basics. You can change any of this later." />
        <VentureDetailsFields state={state} />
      </Card>
      <Card>
        <CardHeader
          title="The idea"
          description="Optional now, but every later analysis starts here. Fill in what you know; leave the rest for the Venture Studio."
        />
        <BriefFields state={state} />
      </Card>
      <div className="flex justify-end gap-3">
        <Link
          href="/ventures"
          className="inline-flex h-10 items-center rounded-md px-4 text-sm text-fg-muted hover:text-fg"
        >
          Cancel
        </Link>
        <SubmitButton pendingLabel="Creating…">Create venture</SubmitButton>
      </div>
    </form>
  );
}
