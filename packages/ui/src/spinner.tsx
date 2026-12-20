import { cn } from "./cn";

export function Spinner({
  size = "md",
  label = "Loading",
  className,
}: {
  size?: "sm" | "md";
  /** Screen-reader text. Pass "" when a parent already announces the state. */
  label?: string;
  className?: string;
}) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center">
      <span
        aria-hidden="true"
        className={cn(
          "animate-spin rounded-full border-2 border-current border-t-transparent",
          size === "sm" ? "size-3.5" : "size-5",
          className,
        )}
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
