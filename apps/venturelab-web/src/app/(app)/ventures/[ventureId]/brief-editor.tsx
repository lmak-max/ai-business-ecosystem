"use client";

import { Alert, Card, CardHeader, TextField } from "@abe/ui";
import { useActionState } from "react";
import { BriefFields } from "@/components/brief-fields";
import { SubmitButton } from "@/components/submit-button";
import type { Brief } from "@/lib/api/types";
import { initialFormState, type FormState } from "@/lib/forms";

export function BriefEditor({
  action,
  brief,
  canEdit,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  brief: Brief | null;
  canEdit: boolean;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const defaults = brief ? { ...brief } : {};
  return (
    <form action={formAction} noValidate>
      <Card>
        <CardHeader
          title="Venture brief"
          description="Saving creates a new version. Earlier versions stay in the History tab."
        />
        {state.message ? (
          <div className="mb-5">
            <Alert tone={state.status === "success" ? "success" : "danger"}>{state.message}</Alert>
          </div>
        ) : null}
        <fieldset disabled={!canEdit} className="flex flex-col gap-5">
          <BriefFields state={state} defaults={defaults} />
          <TextField
            label="What changed?"
            name="change_note"
            maxLength={300}
            placeholder="Narrowed the target customer to informal traders"
            hint="Optional. Shown in the brief history."
            error={state.fieldErrors?.change_note}
          />
        </fieldset>
        {canEdit ? (
          <div className="mt-6 flex justify-end">
            <SubmitButton pendingLabel="Saving…">Save new version</SubmitButton>
          </div>
        ) : null}
      </Card>
    </form>
  );
}
