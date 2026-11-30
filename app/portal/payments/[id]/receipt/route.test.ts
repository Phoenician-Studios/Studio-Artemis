// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const billing = vi.hoisted(() => ({ findReceiptUrl: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/billing-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/billing-service")>()),
  getBillingService: () => billing,
}));

const { ReceiptNotFoundError, ReceiptUnavailableError } =
  await import("@/lib/services/billing-service");
const { GET } = await import("@/app/portal/payments/[id]/receipt/route");

const siteOrigin = "http://localhost:3000";

const requestReceipt = (id = "cs_1") =>
  GET(new Request(`${siteOrigin}/portal/payments/${id}/receipt`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  requireUser.mockResolvedValue({ uid: "client-uid", isAdmin: false });
  billing.findReceiptUrl.mockResolvedValue(
    "https://pay.stripe.com/receipts/ch_1",
  );
});

describe("GET /portal/payments/[id]/receipt", () => {
  it("sends the client to Stripe's receipt for their payment", async () => {
    const response = await requestReceipt();

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://pay.stripe.com/receipts/ch_1",
    );
    expect(requireUser).toHaveBeenCalledWith("/portal/payments/cs_1");
    expect(billing.findReceiptUrl).toHaveBeenCalledWith({
      uid: "client-uid",
      paymentId: "cs_1",
    });
  });

  it("answers 404 for an id that isn't a payment's", async () => {
    const response = await requestReceipt("..");

    expect(response.status).toBe(404);
    expect(billing.findReceiptUrl).not.toHaveBeenCalled();
  });

  it("answers 404 for another client's payment", async () => {
    billing.findReceiptUrl.mockRejectedValue(new ReceiptNotFoundError("cs_1"));

    expect((await requestReceipt()).status).toBe(404);
  });

  it.each([
    ["no receipt yet", new ReceiptUnavailableError("cs_1")],
    ["Stripe can't be reached", new Error("Stripe is down")],
  ])("returns to the payment with a notice when %s", async (_case, error) => {
    billing.findReceiptUrl.mockRejectedValue(error);

    const response = await requestReceipt();

    expect(response.headers.get("location")).toBe(
      `${siteOrigin}/portal/payments/cs_1?receipt=unavailable`,
    );
  });
});
