// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  requestPaymentIdOf,
  requestPaymentOf,
  requestPaymentSync,
} from "@/lib/payment-requests/request-payment";
import { aPayment, aPaymentRequest } from "@/tests/support/portal-fixtures";

const paidOn = new Date("2024-03-05T00:00:00.000Z");
const paidRequest = aPaymentRequest({
  projectRequestId: "req_1",
  status: "paid",
  source: "manual",
  currency: "eur",
  createdAt: paidOn,
  paidAt: paidOn,
  paidAmount: 200000,
});

describe("requestPaymentIdOf", () => {
  it("gives each request one payment id of its own", () => {
    expect(requestPaymentIdOf("pr_1")).toBe("request-pr_1");
  });
});

describe("requestPaymentOf", () => {
  it("is the money of a request the studio recorded as paid", () => {
    expect(requestPaymentOf(paidRequest)).toEqual({
      uid: "ada",
      projectRequestId: "req_1",
      paymentRequestId: "pr_1",
      checkoutSessionId: null,
      invoiceId: null,
      paymentIntentId: null,
      amount: 200000,
      currency: "eur",
      description: "Homepage design and 1 more service",
      status: "paid",
      createdAt: paidOn,
      source: "manual",
    });
  });

  // A request's note can outgrow a payment's, and the services name it.
  it("leaves the request's note off the payment", () => {
    expect(
      requestPaymentOf({ ...paidRequest, note: "x".repeat(400) }),
    ).not.toHaveProperty("note");
  });

  it("falls back to the request's amount and date", () => {
    expect(
      requestPaymentOf({
        ...paidRequest,
        paidAmount: undefined,
        paidAt: undefined,
        createdAt: new Date("2024-01-01T00:00:00.000Z"),
      }),
    ).toMatchObject({
      amount: 200000,
      createdAt: new Date("2024-01-01T00:00:00.000Z"),
    });
  });

  it("is nothing for an open request", () => {
    expect(requestPaymentOf(aPaymentRequest())).toBeUndefined();
  });

  // Stripe's payment state comes from the webhook alone.
  it("is nothing for a request Stripe settled", () => {
    expect(
      requestPaymentOf(aPaymentRequest({ status: "paid" })),
    ).toBeUndefined();
  });
});

describe("requestPaymentSync", () => {
  it("replaces the studio's earlier payments of the request, not Stripe's", () => {
    expect(requestPaymentSync.supersedes(aPayment({ source: "manual" }))).toBe(
      true,
    );
    expect(requestPaymentSync.supersedes(aPayment())).toBe(false);
  });
});
