import { TextField } from "@abe/ui";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("TextField", () => {
  it("links the label, hint and error to the input for screen readers", () => {
    render(<TextField label="Venture name" name="name" hint="Required" error="Give your venture a name" />);
    const input = screen.getByLabelText("Venture name");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = input.getAttribute("aria-describedby") ?? "";
    const texts = describedBy.split(" ").map((id) => document.getElementById(id)?.textContent);
    expect(texts).toEqual(["Required", "Give your venture a name"]);
  });
});
