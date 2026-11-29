// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  openCustomerPortal,
  openPaymentMethodUpdate,
  startPlanCheckout,
} from "./actions";

const billing = vi.hoisted(() => ({
  startPlanCheckout: vi.fn(),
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

const { AlreadySubscribedError, NoBillingAccountError } =
  await import("@/lib/services/billing-service");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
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
