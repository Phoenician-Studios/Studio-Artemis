import { describe, expect, it } from "vitest";
import {
  monthlyPlanLinkSchema,
  paymentLinkSchema,
  paymentRequestFormSchema,
  previewTotalCents,
} from "@/lib/validation/billing";
import type { LineItemCategory } from "@/lib/validation/line-item-category";

const line = (
  amount: string,
  description = "Discovery & UI/UX Design",
  category: LineItemCategory | "" = "design",
) => ({ category, description, amount });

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
      category: "design",
      description: "Final invoice",
      amount: 10000,
    });
    expect(parse("100", "   ").success).toBe(false);
  });

  it("requires a category on every line", () => {
    expect(firstMessage([line("100", "Design", "")])).toMatch(/category/i);
  });

  it("keeps each SOW phase as its own line", () => {
    const parsed = paymentLinkSchema.parse({
      lineItems: [
        line("1000", "Discovery & UI/UX Design", "design"),
        line("4000", "Custom Engineering & Programming", "programming"),
        line("500", "Source code transfer", "software_transfer"),
      ],
    });
    expect(parsed.lineItems.map(({ category }) => category)).toEqual([
      "design",
      "programming",
      "software_transfer",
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
    expect(firstMessage([line("100", description, "programming")])).toMatch(
      /its own .*transfer.* line/i,
    );
  });

  it("refuses a service line billed as a software product", () => {
    expect(
      firstMessage([line("10000", "Mobile app software", "programming")]),
    ).toMatch(/describe the service/i);
  });

  it("lets a transfer line say what is transferred", () => {
    expect(
      paymentLinkSchema.safeParse({
        lineItems: [
          line("500", "Source code and app binaries", "software_transfer"),
        ],
      }).success,
    ).toBe(true);
  });

  it("points the error at the line that caused it", () => {
    const result = paymentLinkSchema.safeParse({
      lineItems: [line("100"), line("100", "Theme zip", "design")],
    });
    expect(result.error?.issues[0]?.path).toEqual([
      "lineItems",
      1,
      "description",
    ]);
  });
});

describe("monthlyPlanLinkSchema", () => {
  const plan = (category: string, description = "Website care") =>
    monthlyPlanLinkSchema.safeParse({ category, description, amount: "80" });

  it("bills a recurring service", () => {
    expect(plan("hosting").data).toEqual({
      category: "hosting",
      description: "Website care",
      amount: 8000,
    });
  });

  it.each(["software_transfer", "downloadable_template", ""])(
    "refuses %j as a monthly charge",
    (category) => {
      expect(plan(category).success).toBe(false);
    },
  );

  it("keeps a downloadable upgrade out of a care plan", () => {
    expect(
      plan("maintenance", "Care plan with downloadable upgrades").success,
    ).toBe(false);
  });
});

describe("paymentRequestFormSchema", () => {
  const item = (
    description: string,
    amount: string,
    category: LineItemCategory | "" = "design",
  ) => ({ category, description, amount });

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
        { category: "design", description: "Homepage design", amount: 120000 },
        {
          category: "design",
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

  it("refuses more than 20 services", () => {
    expect(
      paymentRequestFormSchema.safeParse({
        items: Array.from({ length: 21 }, () => item("Hosting", "10")),
        note: "",
      }).success,
    ).toBe(false);
  });

  it("needs a category for every service", () => {
    const result = paymentRequestFormSchema.safeParse({
      items: [item("Homepage design", "100", "")],
      note: "",
    });
    expect(result.error?.issues[0]?.message).toBe("Pick a category.");
  });

  it("keeps a code handover off a service line", () => {
    const result = paymentRequestFormSchema.safeParse({
      items: [item("App build and source code", "5000", "programming")],
      note: "",
    });
    expect(result.error?.issues[0]?.path).toEqual(["items", 0, "description"]);
    expect(result.error?.issues[0]?.message).toMatch(/handing over/);
  });

  it("lets a transfer line name what is transferred", () => {
    expect(
      paymentRequestFormSchema.safeParse({
        items: [item("Source code transfer", "500", "software_transfer")],
        note: "",
      }).success,
    ).toBe(true);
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
