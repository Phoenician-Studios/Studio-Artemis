import { describe, expect, it } from "vitest";
import { maxPaymentRequestItemDescriptionLength } from "@/lib/validation/payment-request";
import { billingLineFor } from "@/lib/work-items/billing-lines";

describe("billingLineFor", () => {
  it("names the change after its type", () => {
    expect(billingLineFor({ kind: "feature", change: "Add dark mode." })).toBe(
      "Feature: Add dark mode.",
    );
    expect(billingLineFor({ kind: "bug", change: "Fix the menu." })).toBe(
      "Bug: Fix the menu.",
    );
  });

  it("leaves the type off an item of no particular type", () => {
    expect(billingLineFor({ kind: "other", change: "Tidy up." })).toBe(
      "Tidy up.",
    );
  });

  it("folds line breaks and runs of spaces into single spaces", () => {
    expect(
      billingLineFor({
        kind: "content",
        change: "Swap the photo.\n\n  Then  crop it.",
      }),
    ).toBe("Content: Swap the photo. Then crop it.");
  });

  it("trims a long change to fit one Checkout line", () => {
    const line = billingLineFor({ kind: "feature", change: "a".repeat(500) });

    expect(line).toHaveLength(maxPaymentRequestItemDescriptionLength);
    expect(line.startsWith("Feature: aaa")).toBe(true);
    expect(line.endsWith("…")).toBe(true);
  });
});
