import { describe, expect, it } from "vitest";
import { formatMoney, formatRelative } from "@/lib/format";

describe("formatMoney", () => {
  it("formats in the venture's currency", () => {
    expect(formatMoney("2500.5", "USD")).toBe("$2,500.50");
  });
  it("says when no amount is set", () => {
    expect(formatMoney(null, "USD")).toBe("Not set");
  });
  it("falls back for currency codes the runtime does not know", () => {
    expect(formatMoney("10", "XXQ")).toMatch(/10/);
  });
});

describe("formatRelative", () => {
  it("describes recent times in words", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    expect(formatRelative("2026-12-20T11:59:30Z", now)).toBe("just now");
    expect(formatRelative("2026-12-19T12:00:00Z", now)).toBe("yesterday");
  });
});
