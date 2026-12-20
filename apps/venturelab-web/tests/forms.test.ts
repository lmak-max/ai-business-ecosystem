import { describe, expect, it } from "vitest";
import { briefSchema, parseForm, taskSchema, ventureDetailsSchema } from "@/lib/forms";

const base = {
  name: "Solar kiosks",
  tagline: "",
  description: "",
  industry: "",
  country_code: "",
  currency_code: "usd",
  startup_capital: "",
  stage: "idea",
};

describe("venture details form", () => {
  it("normalises codes and turns blanks into nulls", () => {
    const result = parseForm(ventureDetailsSchema, { ...base, country_code: " zw ", startup_capital: "2,500.50" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({
      name: "Solar kiosks",
      tagline: null,
      country_code: "ZW",
      currency_code: "USD",
      startup_capital: "2500.50",
    });
  });

  it("reports each invalid field once, with a friendly message", () => {
    const result = parseForm(ventureDetailsSchema, {
      ...base,
      name: "   ",
      country_code: "Zimbabwe",
      startup_capital: "lots",
      currency_code: "dollars",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state.fieldErrors).toEqual({
      name: "Give your venture a name",
      country_code: "Use a two-letter country code, such as ZW",
      startup_capital: "Enter an amount such as 2500 or 2500.50",
      currency_code: "Use a three-letter currency code, such as USD",
    });
    // Values are kept so the form can be shown again without losing input.
    expect(result.state.values?.country_code).toBe("Zimbabwe");
  });

  it("rejects stages the API does not know", () => {
    expect(parseForm(ventureDetailsSchema, { ...base, stage: "unicorn" }).ok).toBe(false);
  });
});

describe("brief form", () => {
  it("keeps written sections and nulls empty ones", () => {
    const result = parseForm(briefSchema, { problem: " Power cuts ", solution: "", change_note: "" });
    expect(result.ok && result.data).toMatchObject({ problem: "Power cuts", solution: null, change_note: null });
  });
});

describe("task form", () => {
  it("requires a title and accepts an empty due date", () => {
    expect(parseForm(taskSchema, { title: "", priority: "medium", due_date: "" }).ok).toBe(false);
    const ok = parseForm(taskSchema, { title: "Call suppliers", priority: "high", due_date: "" });
    expect(ok.ok && ok.data).toEqual({ title: "Call suppliers", priority: "high", due_date: null });
  });
});
