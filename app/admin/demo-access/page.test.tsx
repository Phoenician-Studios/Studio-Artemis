import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminDemoAccessPage, { metadata } from "@/app/admin/demo-access/page";
import {
  buildDemoAccessRequest,
  buildDemoGrant,
} from "@/tests/support/demo-access-fixtures";

const demoAccess = vi.hoisted(() => ({ listRequests: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/demo-access-service", () => ({
  getDemoAccessService: () => demoAccess,
}));
vi.mock("@/app/admin/demo-access/actions", () => ({
  unlockDemoOnAccount: vi.fn(),
  createDemoLink: vi.fn(),
  declineDemoRequest: vi.fn(),
  revokeDemoGrant: vi.fn(),
}));

const renderPage = async () => render(await AdminDemoAccessPage());

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  demoAccess.listRequests.mockResolvedValue([
    {
      request: buildDemoAccessRequest({ status: "granted" }),
      grants: [buildDemoGrant()],
    },
  ]);
});

describe("AdminDemoAccessPage", () => {
  it("lets only admins in, before reading any request", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/demo-access");
    expect(demoAccess.listRequests).not.toHaveBeenCalled();
  });

  it("lists each request with its grants", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Demo access" }),
    ).toBeVisible();
    expect(screen.getByRole("article", { name: "Grace Hopper" })).toBeVisible();
    expect(screen.getByRole("list", { name: "Access granted" })).toBeVisible();
  });

  it("explains where requests come from while there are none", async () => {
    demoAccess.listRequests.mockResolvedValue([]);

    await renderPage();

    expect(screen.getByText(/No demo requests yet/)).toBeVisible();
  });

  it("is kept out of search results", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
