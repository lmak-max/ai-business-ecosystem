"use client";

import { Alert, Card, CardHeader } from "@abe/ui";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { VentureDetailsFields, type VentureDefaults } from "@/components/venture-details-fields";
import { initialFormState, type FormState } from "@/lib/forms";

export function DetailsEditor({
  action,
  defaults,
  canEdit,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  defaults: VentureDefaults;
  canEdit: boolean;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <form action={formAction} noValidate>
      <Card>
        <CardHeader title="Venture details" />
        {state.message ? (
          <div className="mb-5">
            <Alert tone={state.status === "success" ? "success" : "danger"}>{state.message}</Alert>
          </div>
        ) : null}
        <fieldset disabled={!canEdit}>
          <VentureDetailsFields state={state} defaults={defaults} showStatus />
        </fieldset>
        {canEdit ? (
          <div className="mt-6 flex justify-end">
            <SubmitButton pendingLabel="Saving…">Save details</SubmitButton>
          </div>
        ) : null}
      </Card>
    </form>
  );
}
