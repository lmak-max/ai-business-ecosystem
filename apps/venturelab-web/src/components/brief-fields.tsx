import { TextAreaField } from "@abe/ui";
import type { FormState } from "@/lib/forms";
import { BRIEF_SECTIONS } from "@/lib/options";

export function BriefFields({
  state,
  defaults = {},
}: {
  state: FormState;
  defaults?: Partial<Record<string, string | null>>;
}) {
  return (
    <div className="flex flex-col gap-5">
      {BRIEF_SECTIONS.map((section) => (
        <TextAreaField
          key={section.name}
          label={section.label}
          name={section.name}
          hint={section.hint}
          rows={3}
          maxLength={10000}
          defaultValue={state.values?.[section.name] ?? defaults[section.name] ?? ""}
          error={state.fieldErrors?.[section.name]}
        />
      ))}
    </div>
  );
}
