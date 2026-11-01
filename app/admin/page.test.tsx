import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminRequestsPage, { metadata } from "@/app/admin/page";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";

const adminRequests = vi.hoisted(() => ({ listRequests: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-request-service", () => ({
  getAdminRequestService: () => adminRequests,
}));

const renderPage = async (searchParams: Record<string, string> = {}) =>
  render(
    await AdminRequestsPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminRequests.listRequests.mockResolvedValue([buildProjectRequest()]);
});

describe("AdminRequestsPage", () => {
  it("lets only admins in, before reading any request", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin");
    expect(adminRequests.listRequests).not.toHaveBeenCalled();
  });

  it("lists every request by default", async () => {
    await renderPage();

    expect(adminRequests.listRequests).toHaveBeenCalledWith(undefined);
    expect(
      screen.getByRole("heading", { level: 1, name: "Project requests" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Grace Hopper" })).toBeVisible();
  });

  it("filters by the status in the URL and ignores unknown ones", async () => {
    await renderPage({ status: "quoted" });
    expect(adminRequests.listRequests).toHaveBeenLastCalledWith("quoted");

    await renderPage({ status: "archived" });
    expect(adminRequests.listRequests).toHaveBeenLastCalledWith(undefined);
  });

  it("says when no request matches the filter", async () => {
    adminRequests.listRequests.mockResolvedValue([]);

    await renderPage({ status: "won" });

    expect(screen.getByText("No won requests yet.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("keeps admin pages out of search engines", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
