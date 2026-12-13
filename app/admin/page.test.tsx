import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminRequestsPage, { metadata } from "@/app/admin/page";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";
import { aWorkItem } from "@/tests/support/portal-fixtures";

const adminRequests = vi.hoisted(() => ({ listRequests: vi.fn() }));
const workItems = vi.hoisted(() => ({ listWorkItemsByClient: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-request-service", () => ({
  getAdminRequestService: () => adminRequests,
}));
vi.mock("@/lib/services/work-item-service", () => ({
  getWorkItemService: () => workItems,
}));
vi.mock("@/app/admin/work-item-actions", () => ({
  updateWorkItemStatus: vi.fn(),
  updateWorkItem: vi.fn(),
  deleteWorkItem: vi.fn(),
}));

const ada = { uid: "ada", name: "Ada Lovelace" };

const renderPage = async (searchParams: Record<string, string> = {}) =>
  render(
    await AdminRequestsPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  );

const tabs = () => screen.getByRole("navigation", { name: "Request type" });

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminRequests.listRequests.mockResolvedValue([buildProjectRequest()]);
  workItems.listWorkItemsByClient.mockResolvedValue({
    clients: [ada],
    groups: [{ ...ada, items: [aWorkItem()] }],
    billingStates: new Map(),
  });
});

describe("AdminRequestsPage", () => {
  it("keeps admin pages out of search engines", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("titles the page Requests and links both tabs", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Requests" }),
    ).toBeVisible();
    expect(
      within(tabs()).getByRole("link", { name: "Projects" }),
    ).toHaveAttribute("href", "/admin");
    expect(
      within(tabs()).getByRole("link", { name: "Changes & bugs" }),
    ).toHaveAttribute("href", "/admin?tab=changes");
  });
});

describe("AdminRequestsPage on the projects tab", () => {
  it("lets only admins in, before reading any request", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin");
    expect(adminRequests.listRequests).not.toHaveBeenCalled();
  });

  it("opens by default and lists every request, reading no work items", async () => {
    await renderPage();

    expect(
      within(tabs()).getByRole("link", { name: "Projects" }),
    ).toHaveAttribute("aria-current", "page");
    expect(adminRequests.listRequests).toHaveBeenCalledWith(undefined);
    expect(workItems.listWorkItemsByClient).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Grace Hopper" })).toBeVisible();
  });

  it("shows projects for an unknown tab", async () => {
    await renderPage({ tab: "work-items" });

    expect(adminRequests.listRequests).toHaveBeenCalled();
    expect(workItems.listWorkItemsByClient).not.toHaveBeenCalled();
  });

  it("filters by the status in the URL and ignores unknown ones", async () => {
    await renderPage({ status: "quoted" });
    expect(adminRequests.listRequests).toHaveBeenLastCalledWith("quoted");

    await renderPage({ status: "archived" });
    expect(adminRequests.listRequests).toHaveBeenLastCalledWith(undefined);
  });

  it("keeps its status filter links on the projects tab", async () => {
    await renderPage();

    expect(
      within(
        screen.getByRole("navigation", { name: "Filter by status" }),
      ).getByRole("link", { name: "Quoted" }),
    ).toHaveAttribute("href", "/admin?status=quoted");
  });

  it("says when no request matches the filter", async () => {
    adminRequests.listRequests.mockResolvedValue([]);

    await renderPage({ status: "won" });

    expect(screen.getByText("No won requests yet.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("AdminRequestsPage on the changes tab", () => {
  it("lets only admins in, before reading any item", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage({ tab: "changes" })).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin?tab=changes");
    expect(workItems.listWorkItemsByClient).not.toHaveBeenCalled();
  });

  it("groups open items under each client, reading no project requests", async () => {
    await renderPage({ tab: "changes" });

    expect(
      within(tabs()).getByRole("link", { name: "Changes & bugs" }),
    ).toHaveAttribute("aria-current", "page");
    expect(workItems.listWorkItemsByClient).toHaveBeenCalledWith({
      status: "open",
    });
    expect(adminRequests.listRequests).not.toHaveBeenCalled();
    const group = screen.getByRole("heading", {
      level: 2,
      name: "Ada Lovelace",
    });
    expect(within(group).getByRole("link")).toHaveAttribute(
      "href",
      "/admin/clients/ada",
    );
    expect(
      screen.getByRole("table", { name: "Work items for Ada Lovelace" }),
    ).toHaveTextContent("Home + Services");
  });

  it("filters by the client and status in the URL, keeping the tab in its links", async () => {
    await renderPage({ tab: "changes", client: "ada", status: "done" });

    expect(workItems.listWorkItemsByClient).toHaveBeenCalledWith({
      client: "ada",
      status: "done",
    });
    expect(
      within(
        screen.getByRole("navigation", { name: "Filter by status" }),
      ).getByRole("link", { name: "Blocked" }),
    ).toHaveAttribute("href", "/admin?tab=changes&client=ada&status=blocked");
  });

  it("badges the changes a client was billed for", async () => {
    workItems.listWorkItemsByClient.mockResolvedValue({
      clients: [ada],
      groups: [{ ...ada, items: [aWorkItem({ id: "wi_1" })] }],
      billingStates: new Map([
        ["wi_1", { status: "paid", paymentRequestId: "pr_1" }],
      ]),
    });

    await renderPage({ tab: "changes" });

    expect(within(screen.getByRole("table")).getByText("Paid")).toBeVisible();
  });

  it("says when nothing matches the filters", async () => {
    workItems.listWorkItemsByClient.mockResolvedValue({
      clients: [ada],
      groups: [],
      billingStates: new Map(),
    });

    await renderPage({ tab: "changes", status: "blocked" });

    expect(
      screen.getByText("No work items match these filters."),
    ).toBeVisible();
  });

  it("explains where items come from before there are any", async () => {
    workItems.listWorkItemsByClient.mockResolvedValue({
      clients: [],
      groups: [],
      billingStates: new Map(),
    });

    await renderPage({ tab: "changes" });

    expect(screen.getByText(/No work items yet/)).toBeVisible();
    expect(
      screen.queryByRole("navigation", { name: "Filter by client" }),
    ).not.toBeInTheDocument();
  });
});
