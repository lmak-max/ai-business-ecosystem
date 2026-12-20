/** Display labels for API enums. Values must match the API. */
export const STAGES = [
  { value: "idea", label: "Idea" },
  { value: "research", label: "Research" },
  { value: "validation", label: "Validation" },
  { value: "planning", label: "Planning" },
  { value: "launch", label: "Launch" },
  { value: "growth", label: "Growth" },
] as const;

export const STATUSES = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
] as const;

export const TASK_STATUSES = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "blocked", label: "Blocked" },
  { value: "done", label: "Done" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export const TASK_PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
] as const;

/** A starter list; any ISO 4217 code is accepted. */
export const CURRENCIES = [
  "USD", "EUR", "GBP", "ZAR", "ZWG", "BWP", "ZMW", "KES", "NGN", "GHS",
  "INR", "CNY", "JPY", "AUD", "CAD", "BRL", "AED",
].map((c) => ({ value: c, label: c }));

export const BRIEF_SECTIONS = [
  {
    name: "problem",
    label: "Problem",
    hint: "What problem do customers have today, and how do you know?",
  },
  {
    name: "target_customers",
    label: "Target customers",
    hint: "Who has this problem most? Be specific about who pays.",
  },
  {
    name: "solution",
    label: "Proposed solution",
    hint: "How does your venture solve the problem?",
  },
  {
    name: "value_proposition",
    label: "Value proposition",
    hint: "Why would customers choose you over what they do now?",
  },
  {
    name: "revenue_model",
    label: "Revenue model",
    hint: "How will the venture earn money? Pricing, who pays, how often.",
  },
  {
    name: "competitors_known",
    label: "Known competitors and alternatives",
    hint: "Optional. Who else solves this problem, including informal options?",
  },
  {
    name: "founder_context",
    label: "Founder context",
    hint: "Optional. Your skills, constraints, time and budget.",
  },
] as const;

export type BriefSectionName = (typeof BRIEF_SECTIONS)[number]["name"];

export function labelFor(
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string,
): string {
  return options.find((o) => o.value === value)?.label ?? value;
}
