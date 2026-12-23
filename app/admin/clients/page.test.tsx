import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminClientsPage, { metadata } from "@/app/admin/clients/page";
import type { User } from "@/lib/types/models";
import { aSubscription } from "@/tests/support/portal-fixtures";

const adminClients = vi.hoisted(() => ({
  listClients: vi.fn(),
  listEndingServices: vi.fn(),
}));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-client-service", () => ({
  getAdminClientService: () => adminClients,
}));

const ada: User = {
  id: "ada-uid",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-11-01T12:00:00.000Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminClients.listClients.mockResolvedValue([ada]);
  adminClients.listEndingServices.mockResolvedValue([]);
});

describe("AdminClientsPage", () => {
  it("lets only admins in, before reading any account", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(AdminClientsPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/clients");
    expect(adminClients.listClients).not.toHaveBeenCalled();
  });

  it("lists every client", async () => {
    render(await AdminClientsPage());

    expect(screen.getByRole("link", { name: "Ada Lovelace" })).toBeVisible();
  });

  it("shows services about to end above the clients", async () => {
    const endsOn = new Date("2026-12-01T00:00:00.000Z");
    const plan = aSubscription({ cancelAt: endsOn });
    adminClients.listEndingServices.mockResolvedValue([
      { plan, endsOn, client: ada },
    ]);

    render(await AdminClientsPage());

    expect(screen.getByText("Services ending")).toBeVisible();
  });

  it("explains an empty list", async () => {
    adminClients.listClients.mockResolvedValue([]);

    render(await AdminClientsPage());

    expect(screen.getByText(/No accounts yet/)).toBeVisible();
  });

  it("is kept out of search results", () => {
    expect(metadata.robots).toMatchObject({ index: false });
  });
});
