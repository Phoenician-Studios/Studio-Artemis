import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CurrentPortalNav } from "@/components/portal/current-portal-nav";

const getCurrentUser = vi.hoisted(() => vi.fn());
const portal = vi.hoisted(() => ({
  countDuePaymentRequests: vi.fn(),
  countDueSubscriptionRequests: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => "/portal" }));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser }));
vi.mock("@/lib/services/client-portal-service", () => ({
  getClientPortalService: () => portal,
}));

const renderNav = async () => render(await CurrentPortalNav());

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ uid: "ada" });
  portal.countDuePaymentRequests.mockResolvedValue(2);
  portal.countDueSubscriptionRequests.mockResolvedValue(1);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("CurrentPortalNav", () => {
  it("badges Payments and Billing with what the client still owes", async () => {
    await renderNav();

    expect(
      screen.getByRole("link", { name: "Payments (2 due)" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Billing (1 due)" })).toBeVisible();
    expect(portal.countDueSubscriptionRequests).toHaveBeenCalledWith("ada");
  });

  it("leaves one badge off when its count fails, keeping the other", async () => {
    portal.countDueSubscriptionRequests.mockRejectedValue(new Error("down"));

    await renderNav();

    expect(screen.getByRole("link", { name: "Billing" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Payments (2 due)" }),
    ).toBeVisible();
  });

  it("counts nothing without a session", async () => {
    getCurrentUser.mockResolvedValue(null);

    await renderNav();

    expect(screen.getByRole("link", { name: "Payments" })).toBeVisible();
    expect(portal.countDuePaymentRequests).not.toHaveBeenCalled();
  });
});
