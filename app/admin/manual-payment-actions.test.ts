// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ManualPaymentNotFoundError,
  RequestPaymentReadOnlyError,
  StripePaymentReadOnlyError,
  StripeReferenceRefusedError,
  type StripeReferenceRefusal,
} from "@/lib/services/manual-payment-errors";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import {
  deleteManualPayment,
  recordManualPayment,
  updateManualPayment,
} from "./manual-payment-actions";

const manualPayments = vi.hoisted(() => ({
  recordPayment: vi.fn(),
  updatePayment: vi.fn(),
  deletePayment: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/manual-payment-service", () => ({
  getManualPaymentService: () => manualPayments,
}));

const form = {
  amount: "1,500",
  currency: "usd",
  paidOn: "2024-03-05",
  note: "Bank transfer",
};

const parsed = {
  amount: 150000,
  currency: "usd",
  paidOn: new Date("2024-03-05T00:00:00.000Z"),
  note: "Bank transfer",
};

const target = { projectRequestId: "req_1", paymentId: "pay_1" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-13T10:00:00Z"));
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("recordManualPayment", () => {
  it("records the parsed payment on the project and refreshes the page", async () => {
    expect(await recordManualPayment("req_1", form)).toEqual({
      status: "success",
    });

    expect(requireAdmin).toHaveBeenCalledWith("/admin/requests/req_1");
    expect(manualPayments.recordPayment).toHaveBeenCalledWith("req_1", parsed);
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(recordManualPayment("req_1", form)).rejects.toThrow("404");
    expect(manualPayments.recordPayment).not.toHaveBeenCalled();
  });

  it("checks the admin claim before rejecting an id that can't be a project", async () => {
    expect(await recordManualPayment("a/b", form)).toEqual({
      status: "error",
      message: "That project isn't valid.",
    });
    expect(requireAdmin).toHaveBeenCalledWith("/admin");
    expect(manualPayments.recordPayment).not.toHaveBeenCalled();
  });

  it("returns the first problem with the form", async () => {
    expect(
      await recordManualPayment("req_1", { ...form, amount: "lots" }),
    ).toEqual({
      status: "error",
      message: "Enter an amount, like 2375 or 2,375.50.",
    });
    expect(manualPayments.recordPayment).not.toHaveBeenCalled();
  });

  it("explains a project deleted in the meantime", async () => {
    manualPayments.recordPayment.mockRejectedValue(
      new ProjectRequestNotFoundError("req_1"),
    );

    expect(await recordManualPayment("req_1", form)).toEqual({
      status: "error",
      message: "This project no longer exists. Refresh to see the list.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("passes only the note along with a Stripe ID", async () => {
    await recordManualPayment("req_1", {
      ...form,
      stripeReference: "pi_123",
    });

    expect(manualPayments.recordPayment).toHaveBeenCalledWith("req_1", {
      stripeReference: "pi_123",
      note: "Bank transfer",
    });
  });

  it.each<[StripeReferenceRefusal, string]>([
    [
      "missing",
      "Stripe has no invoice or payment with that ID in this account. Check it and try again.",
    ],
    ["unpaid", "That Stripe invoice or payment isn't paid yet."],
    [
      "refunded",
      "That Stripe payment was refunded, so it can't be recorded as paid.",
    ],
    [
      "no-receipt",
      "Stripe has no receipt for that ID. Use the invoice or payment ID the client paid with.",
    ],
    [
      "other-customer",
      "That Stripe payment belongs to another customer, not this client.",
    ],
    ["taken", "That Stripe payment is already recorded on another payment."],
  ])("explains a Stripe ID refused as %s", async (reason, message) => {
    manualPayments.recordPayment.mockRejectedValue(
      new StripeReferenceRefusedError("pi_123", reason),
    );

    expect(
      await recordManualPayment("req_1", {
        ...form,
        stripeReference: "pi_123",
      }),
    ).toEqual({ status: "error", message });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks to try again when saving fails", async () => {
    manualPayments.recordPayment.mockRejectedValue(new Error("offline"));

    expect(await recordManualPayment("req_1", form)).toEqual({
      status: "error",
      message: "We couldn't record the payment. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
  });
});

describe("updateManualPayment", () => {
  it("saves the parsed payment and refreshes the page", async () => {
    expect(await updateManualPayment("req_1", "pay_1", form)).toEqual({
      status: "success",
    });

    expect(manualPayments.updatePayment).toHaveBeenCalledWith(target, parsed);
    expect(refresh).toHaveBeenCalled();
  });

  it("rejects a payment id that can't be a document", async () => {
    expect(await updateManualPayment("req_1", "a/b", form)).toEqual({
      status: "error",
      message: "That payment isn't valid.",
    });
    expect(manualPayments.updatePayment).not.toHaveBeenCalled();
  });

  it("refuses to change a Stripe payment", async () => {
    manualPayments.updatePayment.mockRejectedValue(
      new StripePaymentReadOnlyError("pay_1"),
    );

    expect(await updateManualPayment("req_1", "pay_1", form)).toEqual({
      status: "error",
      message:
        "Stripe payments update from Stripe only, so this one can't be changed here.",
    });
  });

  it("sends the admin to the payment's request", async () => {
    manualPayments.updatePayment.mockRejectedValue(
      new RequestPaymentReadOnlyError("pay_1"),
    );

    expect(await updateManualPayment("req_1", "pay_1", form)).toEqual({
      status: "error",
      message:
        "This payment follows its payment request. Edit the request to change it.",
    });
  });

  it("explains a payment deleted in the meantime", async () => {
    manualPayments.updatePayment.mockRejectedValue(
      new ManualPaymentNotFoundError("pay_1"),
    );

    expect(await updateManualPayment("req_1", "pay_1", form)).toEqual({
      status: "error",
      message: "This payment no longer exists. Refresh to see the list.",
    });
  });
});

describe("deleteManualPayment", () => {
  it("deletes the payment and refreshes the page", async () => {
    expect(await deleteManualPayment("req_1", "pay_1")).toEqual({
      status: "success",
    });

    expect(requireAdmin).toHaveBeenCalledWith("/admin/requests/req_1");
    expect(manualPayments.deletePayment).toHaveBeenCalledWith(target);
    expect(refresh).toHaveBeenCalled();
  });

  it("refuses to delete a Stripe payment", async () => {
    manualPayments.deletePayment.mockRejectedValue(
      new StripePaymentReadOnlyError("pay_1"),
    );

    expect(await deleteManualPayment("req_1", "pay_1")).toEqual({
      status: "error",
      message:
        "Stripe payments update from Stripe only, so this one can't be changed here.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks to try again when deleting fails", async () => {
    manualPayments.deletePayment.mockRejectedValue(new Error("offline"));

    expect(await deleteManualPayment("req_1", "pay_1")).toEqual({
      status: "error",
      message: "We couldn't delete the payment. Please try again.",
    });
  });
});
