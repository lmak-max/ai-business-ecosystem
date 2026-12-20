import { Badge } from "@abe/ui";
import { labelFor, STAGES, STATUSES } from "@/lib/options";

export function StageBadge({ stage }: { stage: string }) {
  return <Badge tone="accent">{labelFor(STAGES, stage)}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  if (status === "active") return null;
  return <Badge tone={status === "paused" ? "warning" : "neutral"}>{labelFor(STATUSES, status)}</Badge>;
}

/** A small bar showing how much of the core brief is filled in. */
export function CompletenessBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-raised"
        role="meter"
        aria-label="Brief completeness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${value}%` }} />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-fg-muted">{value}%</span>
    </div>
  );
}
