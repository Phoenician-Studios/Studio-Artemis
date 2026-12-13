import { describe, expect, it } from "vitest";
import type { PaymentRequest, PaymentRequestData } from "@/lib/types/models";
import {
  canCancelPaymentRequest,
  chargedAmountOf,
  maxPaymentRequestWorkItems,
  paymentRequestAfterPayment,
  paymentRequestSchema,
  taxPaidOn,
  totalOf,
} from "@/lib/validation/payment-request";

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
