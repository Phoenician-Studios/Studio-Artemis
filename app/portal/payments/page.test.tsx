import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PortalPaymentsPage, { metadata } from "@/app/portal/payments/page";
import { aPayment, aPaymentRequest } from "@/tests/support/portal-fixtures";

const portal = vi.hoisted(() => ({
  listDuePaymentRequests: vi.fn(),
  listPaymentEntries: vi.fn(),
}));
const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/client-portal-service", () => ({
  getClientPortalService: () => portal,
}));
vi.mock("@/app/portal/payments/actions", () => ({
  startPaymentRequestCheckout: vi.fn(),
}));
vi.mock("@/lib/stripe/browser", () => ({ getStripeJs: () => null }));

const due = aPaymentRequest({ id: "pr_due" });

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ uid: "ada", isAdmin: false });
  portal.listDuePaymentRequests.mockResolvedValue([due]);
  portal.listPaymentEntries.mockResolvedValue([
    { kind: "request", request: due },
    { kind: "payment", payment: aPayment({ id: "cs_1" }) },
  ]);
});

describe("PortalPaymentsPage", () => {
  it("is private", () => {
    expect(metadata.robots).toMatchObject({ index: false });
  });

  it("asks for a session before reading any payment", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(PortalPaymentsPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(requireUser).toHaveBeenCalledWith("/portal/payments");
    expect(portal.listPaymentEntries).not.toHaveBeenCalled();
  });

  it("puts what's due on top and lists every payment below", async () => {
    render(await PortalPaymentsPage());

    expect(portal.listPaymentEntries).toHaveBeenCalledWith("ada");
    expect(
      screen.getByRole("region", { name: /requested \$2,000 for/ }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Homepage design and 1 more service" }),
    ).toHaveAttribute("href", "/portal/payments/pr_due");
    expect(screen.getByRole("link", { name: "Project deposit" })).toBeVisible();
  });
});
