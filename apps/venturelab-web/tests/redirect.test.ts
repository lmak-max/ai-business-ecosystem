import { safeNextPath } from "@abe/supabase-auth/redirect";
import { describe, expect, it } from "vitest";

describe("safeNextPath", () => {
  it.each([
    ["/ventures/123?tab=brief", "/ventures/123?tab=brief"],
    ["/dashboard", "/dashboard"],
  ])("allows local path %s", (input, expected) => {
    expect(safeNextPath(input, "/fallback")).toBe(expected);
  });

  it.each([
    "https://evil.example/phish",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "",
    null,
    undefined,
  ])("blocks %s", (input) => {
    expect(safeNextPath(input, "/fallback")).toBe("/fallback");
  });
});
