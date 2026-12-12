import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PortalWorkItemsPage, { metadata } from "@/app/portal/work-items/page";
import { aWorkItem } from "@/tests/support/portal-fixtures";

const workItems = vi.hoisted(() => ({ listClientWorkItems: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/work-item-service", () => ({
  getWorkItemService: () => workItems,
}));
vi.mock("@/app/portal/work-items/actions", () => ({
  addWorkItem: vi.fn(),
  previewWorkItemImport: vi.fn(),
  importWorkItems: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ uid: "ada", isAdmin: false });
  workItems.listClientWorkItems.mockResolvedValue([aWorkItem()]);
});

describe("PortalWorkItemsPage", () => {
  it("is private", () => {
    expect(metadata.robots).toMatchObject({ index: false });
  });

  it("asks for a session before reading any item", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(PortalWorkItemsPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(requireUser).toHaveBeenCalledWith("/portal/work-items");
    expect(workItems.listClientWorkItems).not.toHaveBeenCalled();
  });

  it("lists the client's own items with ways to add some", async () => {
    render(await PortalWorkItemsPage());

    expect(workItems.listClientWorkItems).toHaveBeenCalledWith("ada");
    expect(
      screen.getByRole("heading", { level: 1, name: "Work items" }),
    ).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Your work items" }),
    ).toHaveTextContent("Home + Services");
    expect(screen.getByRole("button", { name: "Add a request" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Import a sheet" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
      "href",
      "/portal/work-items/export.csv",
    );
  });

  it("explains the list when there's nothing on it yet", async () => {
    workItems.listClientWorkItems.mockResolvedValue([]);

    render(await PortalWorkItemsPage());

    expect(
      screen.getByRole("heading", { name: "No work items yet" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Download CSV" }),
    ).not.toBeInTheDocument();
  });
});
