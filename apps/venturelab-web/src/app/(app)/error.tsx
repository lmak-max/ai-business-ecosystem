"use client";

import { Alert, Button } from "@abe/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <Alert title="Something went wrong">
        <p>
          We couldn&rsquo;t load this page. The VentureLab service may be unavailable. Please try again in
          a moment.
        </p>
        {error.digest ? <p className="mt-2 font-mono text-xs">Reference: {error.digest}</p> : null}
      </Alert>
      <Button className="mt-4" variant="secondary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
