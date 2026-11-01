import { describe, expect, it } from "vitest";
import { parseCheckoutOutcome } from "@/lib/validation/checkout-outcome";

describe("parseCheckoutOutcome", () => {
  it("accepts the outcomes Checkout returns with", () => {
    expect(parseCheckoutOutcome("success")).toBe("success");
    expect(parseCheckoutOutcome("canceled")).toBe("canceled");
  });

  it("ignores anything else, including repeated params", () => {
    expect(parseCheckoutOutcome("paid")).toBeUndefined();
    expect(parseCheckoutOutcome(["success", "success"])).toBeUndefined();
    expect(parseCheckoutOutcome(undefined)).toBeUndefined();
  });
});
