import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  monthlyPlanLinkSchema,
  noProjectLink,
  paymentLinkSchema,
  paymentRequestEditSchema,
  paymentRequestFormSchema,
  paymentRequestHistorySchema,
  planRequestEditSchema,
  planRequestFormSchema,
  planRequestHistorySchema,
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

describe("request histories", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T09:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

  describe("paymentRequestHistorySchema", () => {
    it("reads a past day and an open request in USD", () => {
      expect(
        paymentRequestHistorySchema.parse({
          date: "2026-03-14",
          status: "open",
          currency: "usd",
        }),
      ).toEqual({ date: day("2026-03-14"), status: "open", currency: "usd" });
    });

    it("refuses a future day", () => {
      expect(
        paymentRequestHistorySchema.safeParse({
          date: "2027-01-01",
          status: "open",
          currency: "usd",
        }).success,
      ).toBe(false);
    });

    it("lets a request paid outside Stripe be in another currency", () => {
      expect(
        paymentRequestHistorySchema.parse({
          date: "2026-03-14",
          status: "paid",
          currency: "eur",
        }).currency,
      ).toBe("eur");
    });

    it("keeps a request the client pays in the portal in USD", () => {
      expect(
        paymentRequestHistorySchema.parse({
          date: "2026-03-14",
          status: "open",
          currency: "eur",
        }).currency,
      ).toBe("usd");
    });
  });

  describe("planRequestHistorySchema", () => {
    const history = {
      date: "2025-06-01",
      status: "paid",
      currency: "usd",
      endedOn: "",
    } as const;

    it("ignores the end day of a plan that still runs", () => {
      expect(
        planRequestHistorySchema.parse({ ...history, endedOn: "nonsense" }),
      ).toEqual({
        date: day("2025-06-01"),
        status: "paid",
        currency: "usd",
        endedOn: undefined,
      });
    });

    it("reads the end day of an ended plan", () => {
      expect(
        planRequestHistorySchema.parse({
          ...history,
          status: "canceled",
          endedOn: "2026-02-01",
        }).endedOn,
      ).toEqual(day("2026-02-01"));
    });

    it.each([
      ["", /day the plan ended/],
      ["2025-05-01", /can't end before it started/],
      ["2027-01-01", /today or an earlier day/],
    ])("refuses the end day %j of an ended plan", (endedOn, message) => {
      const issue = planRequestHistorySchema.safeParse({
        ...history,
        status: "canceled",
        endedOn,
      }).error?.issues[0];
      expect(issue?.path).toEqual(["endedOn"]);
      expect(issue?.message).toMatch(message);
    });
  });

  it("carries a history on a new payment request", () => {
    expect(
      paymentRequestFormSchema.parse({
        items: [{ description: "Homepage design", amount: "100" }],
        note: "",
        history: { date: "2026-03-14", status: "paid", currency: "usd" },
      }).history,
    ).toEqual({ date: day("2026-03-14"), status: "paid", currency: "usd" });
  });

  it("carries a history on a new plan request", () => {
    expect(
      planRequestFormSchema.parse({
        description: "Website care",
        amount: "49",
        history: {
          date: "2025-06-01",
          status: "paid",
          currency: "usd",
          endedOn: "",
        },
      }),
    ).toMatchObject({ description: "Website care", amount: 4900 });
  });

  describe("paymentRequestEditSchema", () => {
    it("reads no project as no link", () => {
      expect(
        paymentRequestEditSchema.parse({
          note: "",
          projectRequestId: noProjectLink,
        }),
      ).toEqual({ note: undefined, projectRequestId: null });
    });

    it("refuses a project id that can't be a document", () => {
      expect(
        paymentRequestEditSchema.safeParse({
          note: "",
          projectRequestId: "a/b",
        }).success,
      ).toBe(false);
    });
  });

  describe("planRequestEditSchema", () => {
    it("keeps a software product off a renamed plan", () => {
      expect(
        planRequestEditSchema.safeParse({
          projectRequestId: noProjectLink,
          description: "Software licence",
        }).success,
      ).toBe(false);
    });

    it("leaves out what the admin can't change", () => {
      expect(
        planRequestEditSchema.parse({ projectRequestId: "req_1" }),
      ).toEqual({ projectRequestId: "req_1" });
    });
  });
});
