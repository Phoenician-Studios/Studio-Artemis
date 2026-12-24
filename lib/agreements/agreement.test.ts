import { describe, expect, it } from "vitest";
import { buildAgreementDocument } from "@/lib/agreements/agreement-document";
import { agreementStateOf } from "@/lib/agreements/agreement-state";
import { signedAgreementText } from "@/lib/agreements/agreement-text";
import { draftAgreement } from "@/lib/agreements/draft-agreement";
import {
  firstPaymentRequest,
  paymentScheduleOf,
} from "@/lib/agreements/first-payment";
import type { PriceSelection } from "@/lib/pricing/price-selection";
import type { AgreementDocument } from "@/lib/types/models";
import { agreementSchema } from "@/lib/validation/agreement";
import { paymentRequestSchema } from "@/lib/validation/payment-request";
import { aSignature } from "@/tests/support/agreement-fixtures";

const pricedAt = new Date("2026-12-01T12:00:00.000Z");
const sender = { name: "Grace Hopper", email: "grace@example.com" };

const draft = (selection: Partial<PriceSelection> = {}) =>
  draftAgreement(
    { start: "package", pages: 3, addOns: [], ...selection },
    pricedAt,
  );

const textOf = (document: AgreementDocument) => JSON.stringify(document);

const wordingFor = (selection: Partial<PriceSelection> = {}) =>
  textOf(buildAgreementDocument(sender, draft(selection)));

describe("draftAgreement", () => {
  it("lists what the package covers, with its price and hosting", () => {
    const agreement = draft();

    expect(agreement.oneTimeLines).toEqual([
      { name: "Complete package", amount: 129_900 },
    ]);
    expect(agreement.monthlyLines).toEqual([
      { name: "Website hosting", amount: 900 },
    ]);
    expect(agreement.scope.map(({ name }) => name)).toEqual([
      "Google Business Profile",
      "Marketing website",
      "Analytics setup",
      "Google Ads setup",
      "Website hosting",
    ]);
    expect(agreement).toMatchObject({
      includesWebsite: true,
      needsFinalPrice: false,
      pricedAt,
    });
  });

  it("counts the pages the client picked", () => {
    const website = draft({ start: "website", pages: 5 }).scope.find(
      ({ name }) => name === "Marketing website",
    );

    expect(website?.details).toContain("Up to 5 pages.");
  });

  it('waits for a final price when a line is only "from"', () => {
    expect(draft({ addOns: ["online-payments"] }).needsFinalPrice).toBe(true);
  });

  it("fits what is stored, with every add-on picked", () => {
    const everything = draft({
      pages: 20,
      addOns: [
        "admin-dashboard",
        "logo",
        "online-payments",
        "ai-assistant",
        "ads-management",
        "care-pro",
      ],
    });

    expect(agreementSchema.parse(everything)).toEqual(everything);
  });
});

describe("agreementStateOf", () => {
  const daysLater = (days: number) =>
    new Date(pricedAt.getTime() + days * 24 * 60 * 60 * 1000);

  it.each([
    ["ready within 30 days", draft(), 30, "ready"],
    ["in need of a price after them", draft(), 31, "needs-price"],
    [
      'in need of a price with a "from" line',
      draft({ addOns: ["online-payments"] }),
      0,
      "needs-price",
    ],
    ["signed for good", { ...draft(), signature: aSignature() }, 400, "signed"],
  ])("is %s", (_case, agreement, days, state) => {
    expect(agreementStateOf(agreement, daysLater(days))).toBe(state);
  });
});

describe("the first payment", () => {
  it("is half of anything over $1,000", () => {
    expect(paymentScheduleOf(draft())).toEqual({
      totalCents: 129_900,
      firstCents: 64_950,
      balanceCents: 64_950,
    });
  });

  it("is everything up to $1,000", () => {
    const schedule = (cents: number) =>
      paymentScheduleOf({ oneTimeLines: [{ name: "Website", amount: cents }] });

    expect(schedule(100_000).balanceCents).toBe(0);
    expect(schedule(100_001)).toMatchObject({
      firstCents: 50_001,
      balanceCents: 50_000,
    });
  });

  it("bills each service on its own line, once per project", () => {
    const request = firstPaymentRequest(
      { id: "request-1", agreement: draft({ addOns: ["logo"] }) },
      "grace-uid",
      pricedAt,
    );

    expect(request).toMatchObject({
      id: "agreement-request-1",
      uid: "grace-uid",
      projectRequestId: "request-1",
      status: "open",
      items: [
        { description: "Complete package (50% deposit)", amount: 64_950 },
        { description: "Brand logo (50% deposit)", amount: 7_450 },
      ],
      amount: 72_400,
    });
    expect(paymentRequestSchema.safeParse(request).success).toBe(true);
  });
});

describe("buildAgreementDocument", () => {
  it("names both sides and states every price", () => {
    const wording = wordingFor();

    expect(wording).toContain("Studio Artemis LLC");
    expect(wording).toContain("Grace Hopper (grace@example.com)");
    expect(wording).toContain("deposit of $649.50 is due before we begin");
    expect(wording).toContain("remaining $649.50 is due when the work is");
    expect(wording).toContain("$9 a month");
    expect(wording).toContain("needs hosting for as long as it is online");
    expect(wording).toContain("domain name is not included");
  });

  it("offers installments that add up to the one-time price", () => {
    expect(wordingFor()).toContain(
      "3 monthly payments, with no interest or added fees: $433 before we begin work, $433 one month later and $433 two months later",
    );
    expect(wordingFor()).toContain("The first payment is non-refundable.");
    expect(wordingFor()).toContain("late fee in the Terms of Service applies");
    expect(wordingFor({ start: "google-business" })).toContain(
      "$199.67 before we begin work, $199.67 one month later and $199.66 two months later",
    );
  });

  it("names the business when we know it", () => {
    const document = buildAgreementDocument(
      { ...sender, company: "Hopper Logistics" },
      draft(),
    );

    expect(textOf(document)).toContain("on behalf of Hopper Logistics");
  });

  it("leaves out what doesn't apply", () => {
    const wording = wordingFor({ start: "google-business" });

    expect(wording).toContain("The full $599 is due before we begin work.");
    expect(wording).not.toContain("Monthly services");
    expect(wording).not.toContain("domain name");
  });

  it("numbers its sections in order", () => {
    const { sections } = buildAgreementDocument(sender, draft());

    expect(sections.map(({ heading }) => parseInt(heading, 10))).toEqual(
      sections.map((_section, index) => index + 1),
    );
  });
});

describe("signedAgreementText", () => {
  it("holds the signed words, who signed and when", () => {
    const text = signedAgreementText(aSignature());

    expect(text).toContain("1. What we will do");
    expect(text).toContain("- Marketing website: Up to 3 pages.");
    expect(text).toContain(
      "Signed electronically by Grace Hopper (grace@example.com) on Dec 2, 2026",
    );
  });
});
