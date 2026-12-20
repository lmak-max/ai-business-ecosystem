import { Spinner } from "@abe/ui";

export default function Loading() {
  return (
    <div className="flex justify-center py-24 text-fg-muted">
      <Spinner label="Loading" />
    </div>
  );
}
