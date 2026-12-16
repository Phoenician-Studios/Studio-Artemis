// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelPlan,
  openCustomerPortal,
  openPaymentMethodUpdate,
  setPlanAutoPay,
  startPlanCheckout,
  startSubscriptionRequestCheckout,
} from "./actions";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { CheckoutAlreadyCompletedError } from "@/lib/stripe/errors";

const billing = vi.hoisted(() => ({
  startPlanCheckout: vi.fn(),
  startSubscriptionRequestCheckout: vi.fn(),
  setPlanAutoPay: vi.fn(),
  cancelPlan: vi.fn(),
  createPortalSession: vi.fn(),
  createPaymentMethodSession: vi.fn(),
}));
const redirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
);

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth/current-user", () => ({
  requireUser: async () => ({
    uid: "client-uid",
    email: "ada@example.com",
    name: "Ada",
    isAdmin: false,
  }),
}));
vi.mock("@/lib/services/billing-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/billing-service")>()),
  getBillingService: () => billing,
}));

const {
  AlreadySubscribedError,
  NoBillingAccountError,
  PlanEndedError,
  PlanNotFoundError,
} = await import("@/lib/services/billing-service");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("startSubscriptionRequestCheckout", () => {
  it("returns the client secret of an embedded Checkout for the plan", async () => {
    billing.startSubscriptionRequestCheckout.mockResolvedValue({
      id: "cs_1",
      clientSecret: "cs_1_secret",
    });

    expect(await startSubscriptionRequestCheckout("sr_1", false)).toEqual({
      status: "success",
      clientSecret: "cs_1_secret",
    });
    expect(billing.startSubscriptionRequestCheckout).toHaveBeenCalledWith({
      uid: "client-uid",
      subscriptionRequestId: "sr_1",
      autoPay: false,
    });
  });

  it("rejects an auto pay choice that isn't a yes or no", async () => {
    expect(await startSubscriptionRequestCheckout("sr_1", "yes")).toEqual({
      status: "error",
      message: expect.stringMatching(/auto pay/),
    });
    expect(billing.startSubscriptionRequestCheckout).not.toHaveBeenCalled();
  });

  it("rejects an id that isn't a document id", async () => {
    expect(await startSubscriptionRequestCheckout("a/b", true)).toEqual({
      status: "error",
      message: expect.stringMatching(/no longer exists/),
    });
    expect(billing.startSubscriptionRequestCheckout).not.toHaveBeenCalled();
  });

  it.each([
    [new SubscriptionRequestNotFoundError("sr_1"), /no longer exists/],
    [new SubscriptionRequestClosedError("sr_1", "paid"), /already started/],
    [new SubscriptionRequestClosedError("sr_1", "canceled"), /withdrew/],
    [new SubscriptionRequestClosedError("sr_1", "processing"), /on its way/],
    [new CheckoutAlreadyCompletedError("cs_1"), /on its way/],
    [new Error("Stripe is down"), /couldn't reach/],
  ])("explains %s to the client", async (error, message) => {
    billing.startSubscriptionRequestCheckout.mockRejectedValue(error);

    expect(await startSubscriptionRequestCheckout("sr_1", true)).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});

describe("setPlanAutoPay", () => {
  it("changes auto pay on the client's own plan", async () => {
    billing.setPlanAutoPay.mockResolvedValue(undefined);

    expect(await setPlanAutoPay("sub_1", false)).toEqual({
      status: "success",
    });
    expect(billing.setPlanAutoPay).toHaveBeenCalledWith({
      uid: "client-uid",
      subscriptionId: "sub_1",
      autoPay: false,
    });
  });

  it.each([
    ["a/b", true],
    ["sub_1", "off"],
  ])("rejects malformed input %s, %s", async (subscriptionId, autoPay) => {
    expect(await setPlanAutoPay(subscriptionId, autoPay)).toEqual({
      status: "error",
      message: expect.any(String),
    });
    expect(billing.setPlanAutoPay).not.toHaveBeenCalled();
  });

  it.each([
    [new PlanNotFoundError("sub_1"), /no longer exists/],
    [new PlanEndedError("sub_1"), /has ended/],
    [new Error("Stripe is down"), /couldn't reach/],
  ])("explains %s to the client", async (error, message) => {
    billing.setPlanAutoPay.mockRejectedValue(error);

    expect(await setPlanAutoPay("sub_1", true)).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});

describe("cancelPlan", () => {
  it("cancels the client's own plan", async () => {
    billing.cancelPlan.mockResolvedValue(undefined);

    expect(await cancelPlan("sub_1")).toEqual({ status: "success" });
    expect(billing.cancelPlan).toHaveBeenCalledWith({
      uid: "client-uid",
      subscriptionId: "sub_1",
    });
  });

  it("rejects a malformed plan id", async () => {
    expect(await cancelPlan("a/b")).toEqual({
      status: "error",
      message: expect.any(String),
    });
    expect(billing.cancelPlan).not.toHaveBeenCalled();
  });

  it.each([
    [new PlanNotFoundError("sub_1"), /no longer exists/],
    [new PlanEndedError("sub_1"), /already ended/],
    [new Error("Stripe is down"), /couldn't reach/],
  ])("explains %s to the client", async (error, message) => {
    billing.cancelPlan.mockRejectedValue(error);

    expect(await cancelPlan("sub_1")).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});

describe("startPlanCheckout", () => {
  it("returns the client secret of an embedded Checkout for the plan", async () => {
    billing.startPlanCheckout.mockResolvedValue({
      id: "cs_1",
      clientSecret: "cs_1_secret",
    });

    expect(await startPlanCheckout("care_pro")).toEqual({
      status: "success",
      clientSecret: "cs_1_secret",
    });
    expect(redirect).not.toHaveBeenCalled();
    expect(billing.startPlanCheckout).toHaveBeenCalledWith({
      uid: "client-uid",
      plan: "care_pro",
    });
  });

  it("rejects a plan that isn't in the catalog", async () => {
    const result = await startPlanCheckout("platinum");

    expect(result.status).toBe("error");
    expect(billing.startPlanCheckout).not.toHaveBeenCalled();
  });

  it("explains that the client already has the plan", async () => {
    billing.startPlanCheckout.mockRejectedValue(
      new AlreadySubscribedError("care_pro"),
    );

    expect(await startPlanCheckout("care_pro")).toEqual({
      status: "error",
      message: expect.stringMatching(/already/),
    });
  });

  it("shows a generic message when Stripe is unreachable", async () => {
    billing.startPlanCheckout.mockRejectedValue(new Error("ECONNRESET"));

    expect(await startPlanCheckout("care_pro")).toEqual({
      status: "error",
      message: expect.stringMatching(/try again/),
    });
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("openCustomerPortal", () => {
  it("sends the client to the Stripe Customer Portal", async () => {
    billing.createPortalSession.mockResolvedValue(
      "https://billing.stripe.com/p/1",
    );

    await expect(openCustomerPortal()).rejects.toThrow(
      "NEXT_REDIRECT https://billing.stripe.com/p/1",
    );
    expect(billing.createPortalSession).toHaveBeenCalledWith("client-uid");
  });

  it("explains there is nothing to manage before the first payment", async () => {
    billing.createPortalSession.mockRejectedValue(new NoBillingAccountError());

    expect(await openCustomerPortal()).toEqual({
      status: "error",
      message: expect.stringMatching(/first payment/),
    });
  });
});

describe("openPaymentMethodUpdate", () => {
  it("sends the client straight to Stripe's payment method form", async () => {
    billing.createPaymentMethodSession.mockResolvedValue(
      "https://billing.stripe.com/p/2",
    );

    await expect(openPaymentMethodUpdate()).rejects.toThrow(
      "NEXT_REDIRECT https://billing.stripe.com/p/2",
    );
    expect(billing.createPaymentMethodSession).toHaveBeenCalledWith(
      "client-uid",
    );
  });

  it("explains there is no card on file before the first payment", async () => {
    billing.createPaymentMethodSession.mockRejectedValue(
      new NoBillingAccountError(),
    );

    expect(await openPaymentMethodUpdate()).toEqual({
      status: "error",
      message: expect.stringMatching(/first payment/),
    });
  });
});
