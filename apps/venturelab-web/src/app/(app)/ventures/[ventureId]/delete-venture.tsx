"use client";

import { Button, Card, CardHeader, TextField } from "@abe/ui";
import { useState, useTransition } from "react";
import { deleteVenture } from "../actions";

/** Deleting is permanent, so the name must be typed to confirm. */
export function DeleteVenture({ ventureId, name }: { ventureId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <Card className="border-danger/40">
      <CardHeader
        title="Delete this venture"
        description="This permanently deletes the venture, every brief version and all its tasks. It can't be undone."
      />
      {!confirming ? (
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Delete venture…
        </Button>
      ) : (
        <div className="flex flex-col gap-4">
          <TextField
            label={`Type "${name}" to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
          {failed ? <p className="text-sm text-danger" role="alert">The venture could not be deleted. Please try again.</p> : null}
          <div className="flex gap-3">
            <Button
              variant="danger"
              disabled={typed.trim() !== name.trim()}
              loading={pending}
              onClick={() =>
                startTransition(async () => {
                  setFailed(false);
                  const result = await deleteVenture(ventureId);
                  if (result?.error) setFailed(true);
                })
              }
            >
              Delete permanently
            </Button>
            <Button variant="ghost" onClick={() => { setConfirming(false); setTyped(""); }}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
