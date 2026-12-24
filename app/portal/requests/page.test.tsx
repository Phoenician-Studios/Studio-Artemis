import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PortalRequestsPage, { metadata } from "@/app/portal/requests/page";
import { aProjectRequest, aWorkItem } from "@/tests/support/portal-fixtures";

const portal = vi.hoisted(() => ({ listRequests: vi.fn() }));
const workItems = vi.hoisted(() => ({
  listClientWorkItems: vi.fn(),
  listWorkItemBillingStates: vi.fn(),
}));
const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/account-linking-service", () => ({
  getAccountLinkingService: () => ({ linkOwnRequests: vi.fn() }),
}));
vi.mock("@/lib/services/client-portal-service", () => ({
  getClientPortalService: () => portal,
}));
vi.mock("@/lib/services/work-item-service", () => ({
  getWorkItemService: () => workItems,
}));
vi.mock("@/app/portal/requests/actions", () => ({
  addWorkItem: vi.fn(),
  previewWorkItemImport: vi.fn(),
  importWorkItems: vi.fn(),
}));

const renderPage = async (searchParams: Record<string, string> = {}) =>
  render(
    await PortalRequestsPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  );

const tab = (name: string) =>
  within(screen.getByRole("navigation", { name: "Request type" })).getByRole(
    "link",
    { name },
  );

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ uid: "ada", isAdmin: false });
  portal.listRequests.mockResolvedValue([aProjectRequest({ id: "req_1" })]);
  workItems.listClientWorkItems.mockResolvedValue([aWorkItem()]);
  workItems.listWorkItemBillingStates.mockResolvedValue(new Map());
});

describe("PortalRequestsPage", () => {
  it("is private", () => {
    expect(metadata.robots).toMatchObject({ index: false });
  });

  it("asks for a session before reading anything", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(renderPage({ tab: "changes" })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(requireUser).toHaveBeenCalledWith("/portal/requests?tab=changes");
    expect(portal.listRequests).not.toHaveBeenCalled();
    expect(workItems.listClientWorkItems).not.toHaveBeenCalled();
    expect(workItems.listWorkItemBillingStates).not.toHaveBeenCalled();
  });

  it("offers both kinds of request at the top, each opening its tab", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Requests" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Start a new project" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: "Request a change or report a bug" }),
    ).toHaveAttribute("href", "/portal/requests?tab=changes");
  });

  it("shows the client's project requests by default", async () => {
    await renderPage();

    expect(requireUser).toHaveBeenCalledWith("/portal/requests");
    expect(portal.listRequests).toHaveBeenCalledWith("ada");
    expect(workItems.listClientWorkItems).not.toHaveBeenCalled();
    expect(tab("Projects")).toHaveAttribute("aria-current", "page");
    expect(tab("Changes & bugs")).toHaveAttribute(
      "href",
      "/portal/requests?tab=changes",
    );
    expect(
      screen.getByRole("link", { name: /Website, AI phone or chat assistant/ }),
    ).toHaveAttribute("href", "/portal/requests/req_1");
    expect(
      screen.getByRole("link", { name: "Start a project" }),
    ).toHaveAttribute("href", "/contact");
  });

  it("falls back to projects for an unknown tab", async () => {
    await renderPage({ tab: "bugs" });

    expect(portal.listRequests).toHaveBeenCalledWith("ada");
    expect(tab("Projects")).toHaveAttribute("aria-current", "page");
  });

  it("lists the client's own changes with ways to add, import and download", async () => {
    await renderPage({ tab: "changes" });

    expect(workItems.listClientWorkItems).toHaveBeenCalledWith("ada");
    expect(portal.listRequests).not.toHaveBeenCalled();
    expect(tab("Changes & bugs")).toHaveAttribute("aria-current", "page");
    expect(tab("Projects")).toHaveAttribute("href", "/portal/requests");
    expect(
      screen.getByRole("table", { name: "Your changes" }),
    ).toHaveTextContent("Home + Services");
    expect(
      screen.getByRole("button", { name: "Request a feature" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Report a bug" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Import a sheet" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
      "href",
      "/portal/work-items/export.csv",
    );
  });

  it("explains the changes tab when nothing is on it yet", async () => {
    workItems.listClientWorkItems.mockResolvedValue([]);

    await renderPage({ tab: "changes" });

    expect(
      screen.getByRole("heading", { name: "No changes requested yet" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Import a sheet" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Download CSV" }),
    ).not.toBeInTheDocument();
  });

  it("links a billed change to its payment request", async () => {
    workItems.listWorkItemBillingStates.mockResolvedValue(
      new Map([["wi_1", { status: "billed", paymentRequestId: "pr_1" }]]),
    );

    await renderPage({ tab: "changes" });

    expect(workItems.listWorkItemBillingStates).toHaveBeenCalledWith("ada");
    expect(
      within(screen.getByRole("table", { name: "Your changes" })).getByRole(
        "link",
        {
          name: "Awaiting payment: see the payment request for Home + Services",
        },
      ),
    ).toHaveAttribute("href", "/portal/payments/pr_1");
  });
});
