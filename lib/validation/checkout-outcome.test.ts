import { describe, expect, it } from "vitest";
import {
  parseCheckoutOutcome,
  parseCheckoutSessionId,
} from "@/lib/validation/checkout-outcome";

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

describe("parseCheckoutSessionId", () => {
  it("accepts a Checkout Session id", () => {
    expect(parseCheckoutSessionId("cs_test_a1B2c3")).toBe("cs_test_a1B2c3");
  });

  it("drops anything else before it reaches Stripe", () => {
    expect(parseCheckoutSessionId("{CHECKOUT_SESSION_ID}")).toBeUndefined();
    expect(parseCheckoutSessionId("cs_../customers")).toBeUndefined();
    expect(parseCheckoutSessionId(["cs_1", "cs_2"])).toBeUndefined();
    expect(parseCheckoutSessionId(undefined)).toBeUndefined();
  });
});
