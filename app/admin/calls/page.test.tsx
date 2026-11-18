import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminCallsPage, { metadata } from "@/app/admin/calls/page";
import { buildReceptionistCall } from "@/tests/support/receptionist-fixtures";

const adminCalls = vi.hoisted(() => ({ listCalls: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-call-service", () => ({
  getAdminCallService: () => adminCalls,
}));

const renderPage = async () => render(await AdminCallsPage());

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminCalls.listCalls.mockResolvedValue([buildReceptionistCall()]);
});

describe("AdminCallsPage", () => {
  it("lets only admins in, before reading any call", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/calls");
    expect(adminCalls.listCalls).not.toHaveBeenCalled();
  });

  it("lists the calls", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Receptionist calls" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Grace Hopper" })).toBeVisible();
  });

  it("explains where calls come from while there are none", async () => {
    adminCalls.listCalls.mockResolvedValue([]);

    await renderPage();

    expect(screen.getByText(/No calls yet/)).toBeVisible();
  });

  it("is kept out of search results", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
