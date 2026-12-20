"use client";

import { Button, type ButtonProps } from "@abe/ui";
import { useFormStatus } from "react-dom";

/** A submit button that shows progress while its form's action runs. */
export function SubmitButton({ children, pendingLabel, ...props }: ButtonProps & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} {...props}>
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
