import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canTransitionPayment,
  hasReceipt,
  isLinkedToStripe,
  isRecordedByStudio,
  manualPaymentInputSchema,
  paidTotalsOf,
  paymentSchema,
} from "@/lib/validation/payment";
import { aPayment } from "@/tests/support/portal-fixtures";

const firstError = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe("canTransitionPayment", () => {
  it.each([
    ["pending", "paid"],
    ["pending", "failed"],
    ["failed", "paid"],
    ["paid", "refunded"],
    ["paid", "paid"],
  ] as const)("allows %s -> %s", (from, to) => {
    expect(canTransitionPayment(from, to)).toBe(true);
  });

  it.each([
    ["failed", "pending"],
    ["paid", "pending"],
    ["paid", "failed"],
    ["refunded", "paid"],
  ] as const)("refuses the stale %s -> %s", (from, to) => {
    expect(canTransitionPayment(from, to)).toBe(false);
  });
});

describe("hasReceipt", () => {
  it.each(["paid", "refunded"] as const)(
    "offers a receipt once %s",
    (status) => {
      expect(hasReceipt(aPayment({ status }))).toBe(true);
    },
  );

  it.each(["pending", "failed"] as const)(
    "has no receipt while %s",
    (status) => {
      expect(hasReceipt(aPayment({ status }))).toBe(false);
    },
  );

  // Stripe never saw a payment made outside it, so it has no receipt.
  it("has no receipt for a payment the studio recorded", () => {
    expect(hasReceipt(aPayment({ source: "manual", status: "paid" }))).toBe(
      false,
    );
  });

  it("offers Stripe's receipt for a recorded payment linked to Stripe", () => {
    expect(
      hasReceipt(
        aPayment({ source: "manual", status: "paid", stripeReference: "pi_1" }),
      ),
    ).toBe(true);
  });
});

describe("isLinkedToStripe", () => {
  it("is true only for a recorded payment with a Stripe reference", () => {
    expect(
      isLinkedToStripe(aPayment({ source: "manual", stripeReference: "in_1" })),
    ).toBe(true);
    expect(isLinkedToStripe(aPayment({ source: "manual" }))).toBe(false);
    expect(isLinkedToStripe(aPayment())).toBe(false);
  });
});

describe("paymentSchema", () => {
  const stored = {
    uid: "ada",
    checkoutSessionId: "cs_1",
    invoiceId: null,
    paymentIntentId: "pi_1",
    amount: 250000,
    currency: "usd",
    description: "Project deposit",
    status: "paid",
    createdAt: new Date("2026-10-22T15:00:00.000Z"),
  };

  // Payments stored before manual ones existed carry no source.
  it("reads a payment without a source as one from Stripe", () => {
    expect(paymentSchema.parse(stored).source).toBe("stripe");
  });

  it("keeps a manual payment's source and note", () => {
    expect(
      paymentSchema.parse({ ...stored, source: "manual", note: "Wire" }),
    ).toMatchObject({ source: "manual", note: "Wire" });
  });
});

describe("isRecordedByStudio", () => {
  it("tells a manual payment from a Stripe one", () => {
    expect(isRecordedByStudio(aPayment({ source: "manual" }))).toBe(true);
    expect(isRecordedByStudio(aPayment())).toBe(false);
  });

  // Linking only proves the money reached Stripe; the studio still owns
  // the record, so the webhook leaves it alone.
  it("still counts a recorded payment linked to Stripe as the studio's", () => {
    expect(
      isRecordedByStudio(
        aPayment({ source: "manual", stripeReference: "pi_1" }),
      ),
    ).toBe(true);
  });
});

describe("paidTotalsOf", () => {
  it("adds up paid payments from both sources, per currency", () => {
    expect(
      paidTotalsOf([
        aPayment({ amount: 100000 }),
        aPayment({ amount: 25050, source: "manual" }),
        aPayment({ amount: 5000, currency: "eur", source: "manual" }),
      ]),
    ).toEqual([
      { currency: "usd", amount: 125050 },
      { currency: "eur", amount: 5000 },
    ]);
  });

  it.each(["pending", "failed", "refunded"] as const)(
    "leaves out a %s payment",
    (status) => {
      expect(paidTotalsOf([aPayment({ status })])).toEqual([]);
    },
  );
});

describe("manualPaymentInputSchema", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const input = {
    amount: "$2,375.50",
    currency: "usd",
    paidOn: "2024-03-05",
    note: " Bank transfer ",
  };

  it("reads dollars as cents and the day as midnight UTC", () => {
    expect(manualPaymentInputSchema.parse(input)).toEqual({
      amount: 237550,
      currency: "usd",
      paidOn: new Date("2024-03-05T00:00:00.000Z"),
      note: "Bank transfer",
    });
  });

  it("defaults to US dollars and leaves a blank note out", () => {
    const parsed = manualPaymentInputSchema.parse({
      amount: "100",
      paidOn: "2024-03-05",
      note: " ",
    });

    expect(parsed).toMatchObject({ currency: "usd" });
    expect(parsed.note).toBeUndefined();
  });

  it.each(["", "abc", "100,50", "0", "-5"])(
    "rejects the amount %j",
    (amount) => {
      expect(
        manualPaymentInputSchema.safeParse({ ...input, amount }).success,
      ).toBe(false);
    },
  );

  it("rejects a currency the form doesn't offer", () => {
    expect(
      manualPaymentInputSchema.safeParse({ ...input, currency: "jpy" }).success,
    ).toBe(false);
  });

  it("refuses a payment dated in the future", () => {
    expect(
      firstError(
        manualPaymentInputSchema.safeParse({ ...input, paidOn: "2027-01-01" }),
      ),
    ).toBe("Pick today or an earlier day.");
  });

  it("asks for each field in words an admin reads", () => {
    const result = manualPaymentInputSchema.safeParse({
      amount: "",
      paidOn: "",
    });

    expect(result.error?.issues.map(({ message }) => message)).toEqual([
      "Enter an amount, like 2375 or 2,375.50.",
      "Enter a date, like 2026-03-14.",
    ]);
  });

  it("caps the note", () => {
    expect(
      manualPaymentInputSchema.safeParse({ ...input, note: "a".repeat(201) })
        .success,
    ).toBe(false);
  });

  it("leaves a blank Stripe ID out", () => {
    expect(
      manualPaymentInputSchema.parse({ ...input, stripeReference: " " }),
    ).not.toHaveProperty("stripeReference");
  });

  // Stripe sets the amount, currency and day, so whatever the form held
  // for them is dropped, even text that isn't an amount.
  it.each(["in_1Abc", "pi_3Xyz", "ch_9Qrs"])(
    "takes only the note with the Stripe ID %s",
    (stripeReference) => {
      expect(
        manualPaymentInputSchema.parse({
          amount: "abc",
          currency: "usd",
          paidOn: "",
          note: " Old invoice ",
          stripeReference: ` ${stripeReference} `,
        }),
      ).toEqual({ stripeReference, note: "Old invoice" });
    },
  );

  it.each(["cs_1", "sub_1", "pi_", "pi_1 2", "https://dashboard.stripe.com"])(
    "refuses the Stripe ID %j",
    (stripeReference) => {
      expect(
        firstError(
          manualPaymentInputSchema.safeParse({ ...input, stripeReference }),
        ),
      ).toBe("Enter a Stripe invoice (in_…) or payment (pi_… or ch_…) ID.");
    },
  );
});
