/**
 * The colour tokens every product theme must define in its Tailwind `@theme`
 * (as `--color-<token>`). Components in this package use only these names.
 */
export const themeTokens = [
  "canvas", // page background
  "surface", // cards and panels
  "surface-raised", // inputs, hovered rows, popovers
  "border", // hairlines
  "fg", // primary text
  "fg-muted", // secondary text
  "fg-subtle", // hints, placeholders, disabled
  "accent", // primary actions, focus rings
  "accent-hover",
  "accent-fg", // text on accent
  "danger",
  "danger-fg",
  "success",
  "warning",
] as const;

export type ThemeToken = (typeof themeTokens)[number];
