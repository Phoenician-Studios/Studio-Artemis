// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const billing = vi.hoisted(() => ({ findReturnedCheckout: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/services/billing-service", () => ({
  getBillingService: () => billing,
}));

const {
  isPaymentAwaitingWebhook,
  isPlanAwaitingWebhook,
  isReturnedPlanMissing,
  loadReturnedCheckout,
} = await import("./load-returned-checkout");
const { aPaymentRequest, aSubscription, aSubscriptionRequest } =
  await import("@/tests/support/portal-fixtures");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  billing.findReturnedCheckout.mockResolvedValue({
    subscriptionRequestId: "sr_1",
  });
});

describe("loadReturnedCheckout", () => {
  it("asks which request a successful Checkout was for", async () => {
    await expect(
      loadReturnedCheckout("client-uid", {
        checkout: "success",
        session_id: "cs_done",
      }),
    ).resolves.toEqual({ subscriptionRequestId: "sr_1", sessionId: "cs_done" });
    expect(billing.findReturnedCheckout).toHaveBeenCalledWith({
      uid: "client-uid",
      sessionId: "cs_done",
    });
  });

  it.each([
    ["no Checkout return", {}],
    ["a canceled Checkout", { checkout: "canceled", session_id: "cs_done" }],
    ["no session id", { checkout: "success" }],
    ["a malformed session id", { checkout: "success", session_id: "x/y" }],
  ])("skips Stripe for %s", async (_case, params) => {
    await expect(
      loadReturnedCheckout("client-uid", params),
    ).resolves.toBeNull();
    expect(billing.findReturnedCheckout).not.toHaveBeenCalled();
  });

  it("keeps the page working when Stripe can't be reached", async () => {
    billing.findReturnedCheckout.mockRejectedValue(new Error("Stripe is down"));

    await expect(
      loadReturnedCheckout("client-uid", {
        checkout: "success",
        session_id: "cs_done",
      }),
    ).resolves.toBeNull();
  });
});

describe("isPaymentAwaitingWebhook", () => {
  const returned = { paymentRequestId: "pr_1", sessionId: "cs_done" };

  it("holds the open request the client just paid", () => {
    expect(
      isPaymentAwaitingWebhook(aPaymentRequest({ id: "pr_1" }), returned),
    ).toBe(true);
  });

  it.each([
    ["another request", aPaymentRequest({ id: "pr_2" })],
    ["a settled request", aPaymentRequest({ id: "pr_1", status: "paid" })],
    [
      "a request whose debit from that Checkout failed",
      aPaymentRequest({ id: "pr_1", failedCheckoutSessionIds: ["cs_done"] }),
    ],
  ])("lets go of %s", (_case, request) => {
    expect(isPaymentAwaitingWebhook(request, returned)).toBe(false);
  });

  it("holds nothing without a returned Checkout", () => {
    expect(isPaymentAwaitingWebhook(aPaymentRequest(), null)).toBe(false);
  });
});

describe("isPlanAwaitingWebhook", () => {
  const returned = {
    subscriptionRequestId: "sr_1",
    subscriptionId: "sub_1",
    sessionId: "cs_done",
  };

  it("holds the plan request the client just started", () => {
    expect(
      isPlanAwaitingWebhook(aSubscriptionRequest({ id: "sr_1" }), returned),
    ).toBe(true);
  });

  it("lets go once that plan's first payment failed", () => {
    expect(
      isPlanAwaitingWebhook(
        aSubscriptionRequest({ id: "sr_1", failedSubscriptionIds: ["sub_1"] }),
        returned,
      ),
    ).toBe(false);
  });

  it("lets go of another request", () => {
    expect(
      isPlanAwaitingWebhook(aSubscriptionRequest({ id: "sr_2" }), returned),
    ).toBe(false);
  });
});

describe("isReturnedPlanMissing", () => {
  const returned = {
    subscriptionRequestId: "sr_1",
    subscriptionId: "sub_new",
    sessionId: "cs_done",
  };

  it("waits for the plan the client just started to be listed", () => {
    expect(
      isReturnedPlanMissing(returned, [
        aSubscription({ stripeSubscriptionId: "sub_old" }),
      ]),
    ).toBe(true);
  });

  it("stops once the plan is listed", () => {
    expect(
      isReturnedPlanMissing(returned, [
        aSubscription({ stripeSubscriptionId: "sub_new" }),
      ]),
    ).toBe(false);
  });

  it("waits for nothing after a payment request's Checkout or none", () => {
    expect(
      isReturnedPlanMissing(
        { paymentRequestId: "pr_1", sessionId: "cs_1" },
        [],
      ),
    ).toBe(false);
    expect(isReturnedPlanMissing(null, [])).toBe(false);
  });
});
