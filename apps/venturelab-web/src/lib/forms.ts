/**
 * Turn submitted form data into API payloads. The API validates everything
 * again; these checks give fast, friendly messages first.
 */
import { z } from "zod";
import { BRIEF_SECTIONS } from "./options";

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max.toLocaleString("en")} characters`)
    .optional()
    .transform((v) => (v ? v : null));

const countryCode = z
  .string()
  .trim()
  .toUpperCase()
  .refine((v) => v === "" || /^[A-Z]{2}$/.test(v), "Use a two-letter country code, such as ZW")
  .transform((v) => (v === "" ? null : v));

const money = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || /^\d{1,16}(\.\d{1,2})?$/.test(v.replace(/,/g, "")),
    "Enter an amount such as 2500 or 2500.50",
  )
  .transform((v) => (v === "" ? null : v.replace(/,/g, "")));

export const ventureDetailsSchema = z.object({
  name: z.string().trim().min(1, "Give your venture a name").max(200, "Keep the name under 200 characters"),
  tagline: optionalText(300),
  description: optionalText(10000),
  industry: optionalText(200),
  country_code: countryCode,
  currency_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a three-letter currency code, such as USD"),
  startup_capital: money,
  stage: z.enum(["idea", "research", "validation", "planning", "launch", "growth"]),
});

export const ventureUpdateSchema = ventureDetailsSchema.extend({
  status: z.enum(["active", "paused", "archived"]),
});

const briefShape = Object.fromEntries(
  BRIEF_SECTIONS.map((s) => [s.name, optionalText(10000)]),
) as Record<(typeof BRIEF_SECTIONS)[number]["name"], ReturnType<typeof optionalText>>;

export const briefSchema = z.object({
  ...briefShape,
  change_note: optionalText(300),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Describe the task").max(300, "Keep the title under 300 characters"),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  due_date: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Choose a valid date")
    .transform((v) => (v === "" ? null : v)),
});

/** Read string fields from FormData; files and missing fields become "". */
export function formValues(formData: FormData, names: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    names.map((n) => {
      const v = formData.get(n);
      return [n, typeof v === "string" ? v : ""];
    }),
  );
}

export function parseForm<S extends z.ZodType>(
  schema: S,
  values: Record<string, string>,
): { ok: true; data: z.output<S> } | { ok: false; state: FormState } {
  const result = schema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return {
    ok: false,
    state: { status: "error", message: "Please check the highlighted fields.", fieldErrors, values },
  };
}
