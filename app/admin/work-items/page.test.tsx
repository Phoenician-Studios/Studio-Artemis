import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminWorkItemsPage, { metadata } from "@/app/admin/work-items/page";
import { aWorkItem } from "@/tests/support/portal-fixtures";

const workItems = vi.hoisted(() => ({ listWorkItemsByClient: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/work-item-service", () => ({
  getWorkItemService: () => workItems,
}));
vi.mock("@/app/admin/work-items/actions", () => ({
  updateWorkItemStatus: vi.fn(),
  updateWorkItem: vi.fn(),
  deleteWorkItem: vi.fn(),
}));

const ada = { uid: "ada", name: "Ada Lovelace" };

const renderPage = async (searchParams: Record<string, string> = {}) =>
  render(
    await AdminWorkItemsPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  workItems.listWorkItemsByClient.mockResolvedValue({
    clients: [ada],
    groups: [{ ...ada, items: [aWorkItem()] }],
  });
});

describe("AdminWorkItemsPage", () => {
  it("keeps admin pages out of search engines", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("lets only admins in, before reading any item", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/work-items");
    expect(workItems.listWorkItemsByClient).not.toHaveBeenCalled();
  });

  it("groups open items under each client, linked to their page", async () => {
    await renderPage();

    expect(workItems.listWorkItemsByClient).toHaveBeenCalledWith({
      status: "open",
    });
    expect(
      screen.getByRole("heading", { level: 1, name: "Work items" }),
    ).toBeVisible();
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

  it("filters by the client and status in the URL", async () => {
    await renderPage({ client: "ada", status: "done" });

    expect(workItems.listWorkItemsByClient).toHaveBeenCalledWith({
      client: "ada",
      status: "done",
    });
  });

  it("says when nothing matches the filters", async () => {
    workItems.listWorkItemsByClient.mockResolvedValue({
      clients: [ada],
      groups: [],
    });

    await renderPage({ status: "blocked" });

    expect(
      screen.getByText("No work items match these filters."),
    ).toBeVisible();
  });

  it("explains where items come from before there are any", async () => {
    workItems.listWorkItemsByClient.mockResolvedValue({
      clients: [],
      groups: [],
    });

    await renderPage();

    expect(screen.getByText(/No work items yet/)).toBeVisible();
    expect(
      screen.queryByRole("navigation", { name: "Filter by client" }),
    ).not.toBeInTheDocument();
  });
});
