import { describe, expect, it } from "vitest";
import { paymentLinkSchema } from "@/lib/validation/billing";

const parse = (amount: string, description = "Project deposit (50%)") =>
  paymentLinkSchema.safeParse({ amount, description });

describe("paymentLinkSchema", () => {
  it.each([
    ["2375", 237500],
    ["2,375.50", 237550],
    ["$4,750", 475000],
    [" 0.50 ", 50],
    ["100,000", 10000000],
    ["19.9", 1990],
  ])("reads %s dollars as %i cents", (amount, cents) => {
    expect(parse(amount).data?.amount).toBe(cents);
  });

  it.each([
    "",
    "abc",
    "12.345",
    "-5",
    "1e3",
    "100,50",
    "1,0000",
    ",100",
    "1,,000",
  ])("rejects the amount %j", (amount) => {
    expect(parse(amount).success).toBe(false);
  });

  it("rejects amounts below Stripe's 50 cent minimum", () => {
    expect(parse("0.49").error?.issues[0]?.message).toMatch(/\$0\.50/);
  });

  it("rejects amounts above what Checkout can charge", () => {
    expect(parse("1000000").success).toBe(false);
    expect(parse("999999.99").success).toBe(true);
  });

  it("trims the description and requires one", () => {
    expect(parse("100", "  Final invoice  ").data?.description).toBe(
      "Final invoice",
    );
    expect(parse("100", "   ").success).toBe(false);
  });
});
