import { describe, expect, it } from "vitest";
import {
  monthlyPlanLinkSchema,
  paymentLinkSchema,
  paymentRequestFormSchema,
  previewTotalCents,
} from "@/lib/validation/billing";

const line = (amount: string, description = "Discovery & UI/UX Design") => ({
  description,
  amount,
});

const parse = (amount: string, description?: string) =>
  paymentLinkSchema.safeParse({ lineItems: [line(amount, description)] });

const firstMessage = (lineItems: ReturnType<typeof line>[]) =>
  paymentLinkSchema.safeParse({ lineItems }).error?.issues[0]?.message;

describe("paymentLinkSchema amounts", () => {
  it.each([
    ["2375", 237500],
    ["2,375.50", 237550],
    ["$4,750", 475000],
    [" 0.50 ", 50],
    ["100,000", 10000000],
    ["19.9", 1990],
  ])("reads %s dollars as %i cents", (amount, cents) => {
    expect(parse(amount).data?.lineItems[0]?.amount).toBe(cents);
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

  it("caps the total across lines, not just each line", () => {
    expect(firstMessage([line("600000"), line("600000")])).toMatch(
      /\$999,999\.99/,
    );
  });
});

describe("paymentLinkSchema line items", () => {
  it("trims the description and requires one", () => {
    expect(parse("100", "  Final invoice  ").data?.lineItems[0]).toEqual({
      description: "Final invoice",
      amount: 10000,
    });
    expect(parse("100", "   ").success).toBe(false);
  });

  it("keeps each SOW phase as its own line", () => {
    const parsed = paymentLinkSchema.parse({
      lineItems: [
        line("1000", "Discovery & UI/UX Design"),
        line("4000", "Custom Engineering & Programming"),
      ],
    });
    expect(parsed.lineItems).toEqual([
      { description: "Discovery & UI/UX Design", amount: 100000 },
      { description: "Custom Engineering & Programming", amount: 400000 },
    ]);
  });

  it("needs at least one line and at most eight", () => {
    expect(paymentLinkSchema.safeParse({ lineItems: [] }).success).toBe(false);
    expect(
      paymentLinkSchema.safeParse({
        lineItems: Array.from({ length: 9 }, () => line("100")),
      }).success,
    ).toBe(false);
  });

  it.each([
    "Mobile app source code",
    "Theme zip",
    "iOS binary",
    "Downloadable template",
    "Software license",
  ])("keeps a handover (%s) out of a service line", (description) => {
    expect(firstMessage([line("100", description)])).toMatch(
      /handover of code or files/,
    );
  });

  it("refuses a service line billed as a software product", () => {
    expect(firstMessage([line("10000", "Mobile app software")])).toMatch(
      /describe the service/i,
    );
  });

  it("points the error at the line that caused it", () => {
    const result = paymentLinkSchema.safeParse({
      lineItems: [line("100"), line("100", "Theme zip")],
    });
    expect(result.error?.issues[0]?.path).toEqual([
      "lineItems",
      1,
      "description",
    ]);
  });
});

describe("monthlyPlanLinkSchema", () => {
  const plan = (description: string) =>
    monthlyPlanLinkSchema.safeParse({ description, amount: "80" });

  it("bills a recurring service", () => {
    expect(plan("Website care").data).toEqual({
      description: "Website care",
      amount: 8000,
    });
  });

  it("keeps a downloadable upgrade out of a care plan", () => {
    expect(plan("Care plan with downloadable upgrades").success).toBe(false);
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
        {
          description: "Booking integration",
          amount: 80050,
        },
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

  it("carries the work items the request bills", () => {
    expect(
      paymentRequestFormSchema.parse({
        items: [item("Feature: dark mode", "100")],
        note: "",
        workItemIds: ["wi_1", "wi_2"],
      }).workItemIds,
    ).toEqual(["wi_1", "wi_2"]);
  });

  it("refuses work item ids that repeat or aren't document ids", () => {
    const parses = (workItemIds: string[]) =>
      paymentRequestFormSchema.safeParse({
        items: [item("Hosting", "10")],
        note: "",
        workItemIds,
      }).success;

    expect(parses(["wi_1", "wi_1"])).toBe(false);
    expect(parses(["a/b"])).toBe(false);
  });

  it("refuses more than 20 services", () => {
    expect(
      paymentRequestFormSchema.safeParse({
        items: Array.from({ length: 21 }, () => item("Hosting", "10")),
        note: "",
      }).success,
    ).toBe(false);
  });

  it("keeps a code handover off a service line", () => {
    const result = paymentRequestFormSchema.safeParse({
      items: [item("App build and source code", "5000")],
      note: "",
    });
    expect(result.error?.issues[0]?.path).toEqual(["items", 0, "description"]);
    expect(result.error?.issues[0]?.message).toMatch(
      /handover of code or files/,
    );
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
