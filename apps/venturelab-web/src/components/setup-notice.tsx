import { Alert } from "@abe/ui";

/** Shown instead of pretending to work when configuration is missing. */
export function SetupNotice({ missing }: { missing: string[] }) {
  return (
    <Alert tone="accent" title="VentureLab isn't connected yet">
      <p>
        Sign-in and saving need a Supabase project and the VentureLab API. Set these environment
        variables, then restart the app:
      </p>
      <ul className="mt-2 list-disc pl-5 font-mono text-xs">
        {missing.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <p className="mt-2">See docs/development.md in the repository.</p>
    </Alert>
  );
}
