// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AgreementUnsignedError } from "@/lib/services/agreement-errors";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
} from "@/lib/services/payment-request-errors";
import { CheckoutAlreadyCompletedError } from "@/lib/stripe/errors";
import { startPaymentRequestCheckout } from "./actions";

const billing = vi.hoisted(() => ({ startPaymentRequestCheckout: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/billing-service", () => ({
  getBillingService: () => billing,
}));

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({
    uid: "client-uid",
    email: "ada@example.com",
    name: "Ada",
    isAdmin: false,
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("startPaymentRequestCheckout", () => {
  it("opens Checkout for the signed-in client's request", async () => {
    billing.startPaymentRequestCheckout.mockResolvedValue({
      id: "cs_1",
      clientSecret: "cs_1_secret",
    });

    expect(await startPaymentRequestCheckout("pr_1")).toEqual({
      status: "success",
      clientSecret: "cs_1_secret",
    });
    expect(requireUser).toHaveBeenCalledWith("/portal/payments/pr_1");
    expect(billing.startPaymentRequestCheckout).toHaveBeenCalledWith({
      uid: "client-uid",
      paymentRequestId: "pr_1",
    });
  });

  it("rejects an id that isn't a document id", async () => {
    expect((await startPaymentRequestCheckout("a/b")).status).toBe("error");
    expect(billing.startPaymentRequestCheckout).not.toHaveBeenCalled();
  });

  it.each([
    [new PaymentRequestNotFoundError("pr_1"), /no longer exists/],
    [new AgreementUnsignedError("request-1"), /Sign your agreement/],
    [new PaymentRequestClosedError("pr_1", "paid"), /already paid/],
    [new PaymentRequestClosedError("pr_1", "canceled"), /withdrew/],
    [new PaymentRequestClosedError("pr_1", "processing"), /on its way/],
    [new CheckoutAlreadyCompletedError("cs_1"), /on its way/],
    [new Error("Stripe is down"), /couldn't reach/],
  ])("explains %s", async (error, message) => {
    billing.startPaymentRequestCheckout.mockRejectedValue(error);

    expect(await startPaymentRequestCheckout("pr_1")).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});
