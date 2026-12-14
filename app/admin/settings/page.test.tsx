import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminSettingsPage, { metadata } from "@/app/admin/settings/page";
import type { User } from "@/lib/types/models";

const adminClients = vi.hoisted(() => ({ listAdmins: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-client-service", () => ({
  getAdminClientService: () => adminClients,
}));
vi.mock("@/app/admin/settings/actions", () => ({
  grantAdminAccess: vi.fn(),
}));

const owner: User = {
  id: "admin-uid",
  email: "owner@example.com",
  displayName: "Studio Owner",
  role: "admin",
  stripeCustomerId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminClients.listAdmins.mockResolvedValue([owner]);
});

describe("AdminSettingsPage", () => {
  it("lets only admins in, before reading any account", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(AdminSettingsPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/settings");
    expect(adminClients.listAdmins).not.toHaveBeenCalled();
  });

  it("lists the admins and offers to add one", async () => {
    render(await AdminSettingsPage());

    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeVisible();
    expect(screen.getByRole("list", { name: "Admins" })).toHaveTextContent(
      "Studio Owner",
    );
    expect(screen.getByLabelText("Email")).toBeVisible();
    expect(screen.getByRole("button", { name: "Make admin" })).toBeVisible();
  });

  it("is kept out of search results", () => {
    expect(metadata.robots).toMatchObject({ index: false });
  });
});
