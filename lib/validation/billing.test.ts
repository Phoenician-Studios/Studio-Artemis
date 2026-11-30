import { describe, expect, it } from "vitest";
import {
  paymentLinkSchema,
  paymentRequestFormSchema,
  previewTotalCents,
} from "@/lib/validation/billing";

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

describe("paymentRequestFormSchema", () => {
  const item = (description: string, amount: string) => ({
    description,
    amount,
  });

  it("parses each service into cents and trims the note", () => {
    expect(
      paymentRequestFormSchema.parse({
        items: [
          item(" Homepage design ", "1,200"),
          item("Booking integration", "800.50"),
        ],
        note: "  Due before kickoff.  ",
      }),
    ).toEqual({
      items: [
        { description: "Homepage design", amount: 120000 },
        { description: "Booking integration", amount: 80050 },
      ],
      note: "Due before kickoff.",
    });
  });

  it("drops an empty note", () => {
    expect(
      paymentRequestFormSchema.parse({
        items: [item("Homepage design", "100")],
        note: "   ",
      }).note,
    ).toBeUndefined();
  });

  it("needs at least one service", () => {
    expect(
      paymentRequestFormSchema.safeParse({ items: [], note: "" }).success,
    ).toBe(false);
  });

  it("needs a description for every service", () => {
    const result = paymentRequestFormSchema.safeParse({
      items: [item("", "100")],
      note: "",
    });
    expect(result.error?.issues[0]?.path).toEqual(["items", 0, "description"]);
  });

  it("refuses more than 20 services", () => {
    expect(
      paymentRequestFormSchema.safeParse({
        items: Array.from({ length: 21 }, () => item("Hosting", "10")),
        note: "",
      }).success,
    ).toBe(false);
  });

  it("refuses a total above what Checkout can charge", () => {
    const result = paymentRequestFormSchema.safeParse({
      items: [item("Build", "999,999"), item("Hosting", "1")],
      note: "",
    });
    expect(result.error?.issues[0]?.message).toMatch(/\$999,999\.99/);
  });
});

describe("previewTotalCents", () => {
  it("adds the amounts typed so far, skipping ones that don't parse yet", () => {
    expect(previewTotalCents(["1,200", "800.50", "", "12.3.4"])).toBe(200050);
  });
});
