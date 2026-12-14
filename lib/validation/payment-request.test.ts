import { describe, expect, it } from "vitest";
import type { PaymentRequest, PaymentRequestData } from "@/lib/types/models";
import {
  canCancelPaymentRequest,
  chargedAmountOf,
  isStripeBackedPaymentRequest,
  maxPaymentRequestWorkItems,
  paymentRequestAfterPayment,
  paymentRequestHasReceipt,
  paymentRequestSchema,
  taxPaidOn,
  totalOf,
} from "@/lib/validation/payment-request";
import { maxWorkItemImportRows } from "@/lib/validation/work-item";

const requestData: PaymentRequestData = {
  uid: "client-uid",
  items: [
    { description: "Homepage design", amount: 120000 },
    { description: "Booking integration", amount: 80000 },
  ],
  amount: 200000,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
  source: "stripe",
};

const openRequest: PaymentRequest = { ...requestData, id: "pr_1" };

const paidAt = new Date("2026-11-02T00:00:00.000Z");

describe("paymentRequestSchema", () => {
  it("accepts an itemised request whose amount is the sum of its items", () => {
    expect(paymentRequestSchema.parse(requestData)).toEqual(requestData);
  });

  it("rejects an amount that doesn't match the items", () => {
    expect(
      paymentRequestSchema.safeParse({ ...requestData, amount: 1 }).success,
    ).toBe(false);
  });

  it("needs at least one item", () => {
    expect(
      paymentRequestSchema.safeParse({ ...requestData, items: [], amount: 0 })
        .success,
    ).toBe(false);
  });

  it("keeps the work items a request bills", () => {
    const bundled = { ...requestData, workItemIds: ["wi_1", "wi_2"] };

    expect(paymentRequestSchema.parse(bundled)).toEqual(bundled);
  });

  it("rejects an empty, repeated or oversized list of work items", () => {
    const parses = (workItemIds: string[]) =>
      paymentRequestSchema.safeParse({ ...requestData, workItemIds }).success;
    const tooMany = Array.from(
      { length: maxPaymentRequestWorkItems + 1 },
      (_, index) => `wi_${index}`,
    );

    expect(parses([])).toBe(false);
    expect(parses(["wi_1", "wi_1"])).toBe(false);
    expect(parses(tooMany)).toBe(false);
  });
});

describe("maxPaymentRequestWorkItems", () => {
  it("bills a whole imported sheet in one request", () => {
    expect(maxPaymentRequestWorkItems).toBe(maxWorkItemImportRows);
  });
});

describe("totalOf", () => {
  it("adds up the items", () => {
    expect(totalOf(openRequest.items)).toBe(200000);
  });
});

describe("paymentRequestAfterPayment", () => {
  it("marks an open request paid with the session that paid it", () => {
    expect(
      paymentRequestAfterPayment(openRequest, {
        status: "paid",
        checkoutSessionId: "cs_1",
        amount: 200000,
        at: paidAt,
      }),
    ).toEqual({
      ...openRequest,
      status: "paid",
      checkoutSessionId: "cs_1",
      paidAt,
      paidAmount: 200000,
    });
  });

  it("records the taxed total Stripe charged, apart from the subtotal", () => {
    const paid = paymentRequestAfterPayment(openRequest, {
      status: "paid",
      checkoutSessionId: "cs_1",
      amount: 214000,
      at: paidAt,
    });

    expect(paid).toMatchObject({ amount: 200000, paidAmount: 214000 });
    expect(paid && chargedAmountOf(paid)).toBe(214000);
    expect(paid && taxPaidOn(paid)).toBe(14000);
  });

  it("asks for the subtotal until Stripe reports what it charged", () => {
    expect(chargedAmountOf(openRequest)).toBe(200000);
    expect(taxPaidOn(openRequest)).toBe(0);
  });

  it("leaves a paid request alone, so a replayed event changes nothing", () => {
    const paid = { ...openRequest, status: "paid" as const, paidAt };
    expect(
      paymentRequestAfterPayment(paid, {
        status: "paid",
        checkoutSessionId: "cs_2",
        amount: 200000,
        at: new Date(),
      }),
    ).toBeUndefined();
  });

  it("marks a request processing while a bank debit clears", () => {
    expect(
      paymentRequestAfterPayment(openRequest, {
        status: "pending",
        checkoutSessionId: "cs_1",
        amount: 200000,
        at: paidAt,
      }),
    ).toEqual({
      ...openRequest,
      status: "processing",
      checkoutSessionId: "cs_1",
    });
  });

  it("never moves a paid request back to processing", () => {
    const paid = { ...openRequest, status: "paid" as const, paidAt };
    expect(
      paymentRequestAfterPayment(paid, {
        status: "pending",
        checkoutSessionId: "cs_1",
        amount: 200000,
        at: paidAt,
      }),
    ).toBeUndefined();
  });

  it("remembers a failure that arrives before its pending event", () => {
    expect(
      paymentRequestAfterPayment(openRequest, {
        status: "failed",
        checkoutSessionId: "cs_1",
        amount: 200000,
        at: paidAt,
      }),
    ).toEqual({ ...openRequest, failedCheckoutSessionIds: ["cs_1"] });
  });

  it("ignores a late pending event from a session that already failed", () => {
    expect(
      paymentRequestAfterPayment(
        { ...openRequest, failedCheckoutSessionIds: ["cs_1"] },
        {
          status: "pending",
          checkoutSessionId: "cs_1",
          amount: 200000,
          at: paidAt,
        },
      ),
    ).toBeUndefined();
  });

  it("ignores a failure it already recorded", () => {
    expect(
      paymentRequestAfterPayment(
        { ...openRequest, failedCheckoutSessionIds: ["cs_1"] },
        {
          status: "failed",
          checkoutSessionId: "cs_1",
          amount: 200000,
          at: paidAt,
        },
      ),
    ).toBeUndefined();
  });

  it("reopens a request when its processing payment fails", () => {
    const processing = {
      ...openRequest,
      status: "processing" as const,
      checkoutSessionId: "cs_1",
    };
    expect(
      paymentRequestAfterPayment(processing, {
        status: "failed",
        checkoutSessionId: "cs_1",
        amount: 200000,
        at: paidAt,
      }),
    ).toEqual({ ...openRequest, failedCheckoutSessionIds: ["cs_1"] });
  });

  it("keeps processing when another session fails", () => {
    const processing = {
      ...openRequest,
      status: "processing" as const,
      checkoutSessionId: "cs_1",
    };
    expect(
      paymentRequestAfterPayment(processing, {
        status: "failed",
        checkoutSessionId: "cs_other",
        amount: 200000,
        at: paidAt,
      }),
    ).toEqual({ ...processing, failedCheckoutSessionIds: ["cs_other"] });
  });

  it("still records money that arrives after the admin canceled", () => {
    const canceled = {
      ...openRequest,
      status: "canceled" as const,
      canceledAt: paidAt,
    };
    expect(
      paymentRequestAfterPayment(canceled, {
        status: "paid",
        checkoutSessionId: "cs_1",
        amount: 200000,
        at: paidAt,
      })?.status,
    ).toBe("paid");
  });
});

describe("canCancelPaymentRequest", () => {
  it.each([
    ["open", true],
    ["processing", false],
    ["paid", false],
    ["canceled", false],
  ] as const)("%s -> %s", (status, expected) => {
    expect(canCancelPaymentRequest(status)).toBe(expected);
  });
});

describe("paymentRequestSchema source", () => {
  it("reads a request stored before manual ones existed as Stripe's", () => {
    const older = { ...requestData, source: undefined };
    expect(paymentRequestSchema.parse(older).source).toBe("stripe");
  });
});

describe("paymentRequestAfterPayment on a manual request", () => {
  it("never lets a Stripe event change a request the studio recorded", () => {
    const manual: PaymentRequest = {
      ...openRequest,
      source: "manual",
      status: "paid",
      paidAt,
    };
    expect(
      paymentRequestAfterPayment(manual, {
        status: "failed",
        checkoutSessionId: "cs_1",
        amount: 200000,
        at: paidAt,
      }),
    ).toBeUndefined();
  });
});

describe("paymentRequestHasReceipt", () => {
  it("has Stripe's receipt once paid through Checkout", () => {
    expect(paymentRequestHasReceipt({ source: "stripe", status: "paid" })).toBe(
      true,
    );
  });

  it("has none before it's paid, or when the studio recorded it", () => {
    expect(paymentRequestHasReceipt({ source: "stripe", status: "open" })).toBe(
      false,
    );
    expect(paymentRequestHasReceipt({ source: "manual", status: "paid" })).toBe(
      false,
    );
  });
});

describe("isStripeBackedPaymentRequest", () => {
  it("is false for an open request no Checkout has touched", () => {
    expect(isStripeBackedPaymentRequest(openRequest)).toBe(false);
  });

  it("is false for a request the studio recorded", () => {
    expect(
      isStripeBackedPaymentRequest({
        ...openRequest,
        source: "manual",
        status: "paid",
      }),
    ).toBe(false);
  });

  it("is true once a Checkout is stored on it", () => {
    expect(
      isStripeBackedPaymentRequest({
        ...openRequest,
        checkoutSessionId: "cs_1",
      }),
    ).toBe(true);
  });

  it("is true once a Checkout's bank debit failed", () => {
    expect(
      isStripeBackedPaymentRequest({
        ...openRequest,
        failedCheckoutSessionIds: ["cs_1"],
      }),
    ).toBe(true);
  });

  it("is true for a Stripe request that is no longer open", () => {
    expect(
      isStripeBackedPaymentRequest({ ...openRequest, status: "canceled" }),
    ).toBe(true);
  });
});
