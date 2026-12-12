// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { WorkItemNotFoundError } from "@/lib/services/work-item-errors";
import {
  addWorkItemForClient,
  deleteWorkItem,
  updateWorkItem,
  updateWorkItemStatus,
} from "./actions";

const workItems = vi.hoisted(() => ({
  addAdminWorkItem: vi.fn(),
  updateWorkItem: vi.fn(),
  deleteWorkItem: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/work-item-service", () => ({
  getWorkItemService: () => workItems,
}));

const admin = {
  uid: "admin-uid",
  email: "owner@example.com",
  name: "Owner",
  isAdmin: true,
};

const form = {
  kind: "bug",
  priority: "quick_win",
  status: "in_progress",
  where: " Header + footer ",
  change: "Fix the phone link.",
  doneWhen: "",
};

const notAnAdmin = () =>
  requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue(admin);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("updateWorkItemStatus", () => {
  it("saves the new status and refreshes the page", async () => {
    expect(await updateWorkItemStatus("wi_1", "done")).toEqual({
      status: "success",
    });
    expect(requireAdmin).toHaveBeenCalledWith("/admin/work-items");
    expect(workItems.updateWorkItem).toHaveBeenCalledWith("wi_1", {
      status: "done",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    notAnAdmin();

    await expect(updateWorkItemStatus("wi_1", "done")).rejects.toThrow("404");
    expect(workItems.updateWorkItem).not.toHaveBeenCalled();
  });

  it.each([
    ["wi_1", "shipped"],
    ["a/b", "done"],
    [42, "done"],
  ])("rejects the item %j with status %j", async (itemId, status) => {
    expect((await updateWorkItemStatus(itemId, status)).status).toBe("error");
    expect(workItems.updateWorkItem).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("explains that the item no longer exists", async () => {
    workItems.updateWorkItem.mockRejectedValueOnce(
      new WorkItemNotFoundError("wi_1"),
    );

    expect(await updateWorkItemStatus("wi_1", "done")).toEqual({
      status: "error",
      message: "This work item no longer exists. Refresh to see the list.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks the admin to try again when saving fails", async () => {
    workItems.updateWorkItem.mockRejectedValueOnce(new Error("offline"));

    expect(await updateWorkItemStatus("wi_1", "done")).toEqual({
      status: "error",
      message: "We couldn't save the change. Please try again.",
    });
  });
});

describe("updateWorkItem", () => {
  it("saves every field from the edit form", async () => {
    expect(await updateWorkItem("wi_1", { ...form, order: "3" })).toEqual({
      status: "success",
    });
    expect(workItems.updateWorkItem).toHaveBeenCalledWith("wi_1", {
      kind: "bug",
      priority: "quick_win",
      status: "in_progress",
      where: "Header + footer",
      change: "Fix the phone link.",
      doneWhen: null,
      order: 3,
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    notAnAdmin();

    await expect(updateWorkItem("wi_1", form)).rejects.toThrow("404");
    expect(workItems.updateWorkItem).not.toHaveBeenCalled();
  });

  it("explains invalid input without saving", async () => {
    expect(await updateWorkItem("wi_1", { ...form, order: "0" })).toEqual({
      status: "error",
      message: "Enter a whole number from 1, like 3.",
    });
    expect(await updateWorkItem("a/b", { ...form, order: "1" })).toEqual({
      status: "error",
      message: "That work item isn't valid.",
    });
    expect(workItems.updateWorkItem).not.toHaveBeenCalled();
  });

  it("explains that the item no longer exists", async () => {
    workItems.updateWorkItem.mockRejectedValueOnce(
      new WorkItemNotFoundError("wi_1"),
    );

    expect((await updateWorkItem("wi_1", { ...form, order: "1" })).status).toBe(
      "error",
    );
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("deleteWorkItem", () => {
  it("deletes the item and refreshes the page", async () => {
    expect(await deleteWorkItem("wi_1")).toEqual({ status: "success" });
    expect(workItems.deleteWorkItem).toHaveBeenCalledWith("wi_1");
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    notAnAdmin();

    await expect(deleteWorkItem("wi_1")).rejects.toThrow("404");
    expect(workItems.deleteWorkItem).not.toHaveBeenCalled();
  });

  it("rejects an id that can't be a document", async () => {
    expect((await deleteWorkItem("..")).status).toBe("error");
    expect(workItems.deleteWorkItem).not.toHaveBeenCalled();
  });

  it("explains that the item is already gone", async () => {
    workItems.deleteWorkItem.mockRejectedValueOnce(
      new WorkItemNotFoundError("wi_1"),
    );

    expect(await deleteWorkItem("wi_1")).toEqual({
      status: "error",
      message: "This work item no longer exists. Refresh to see the list.",
    });
  });

  it("asks the admin to try again when deleting fails", async () => {
    workItems.deleteWorkItem.mockRejectedValueOnce(new Error("offline"));

    expect(await deleteWorkItem("wi_1")).toEqual({
      status: "error",
      message: "We couldn't delete the item. Please try again.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("addWorkItemForClient", () => {
  it("adds the item to the client's list as the admin", async () => {
    workItems.addAdminWorkItem.mockResolvedValue({ id: "wi_2" });

    expect(await addWorkItemForClient("ada-uid", form)).toEqual({
      status: "success",
    });
    expect(workItems.addAdminWorkItem).toHaveBeenCalledWith(
      "admin-uid",
      "ada-uid",
      {
        kind: "bug",
        priority: "quick_win",
        status: "in_progress",
        where: "Header + footer",
        change: "Fix the phone link.",
      },
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    notAnAdmin();

    await expect(addWorkItemForClient("ada-uid", form)).rejects.toThrow("404");
    expect(workItems.addAdminWorkItem).not.toHaveBeenCalled();
  });

  it("explains invalid input without storing anything", async () => {
    expect(
      await addWorkItemForClient("ada-uid", { ...form, where: " " }),
    ).toEqual({
      status: "error",
      message: "Say where on your site this goes.",
    });
    expect((await addWorkItemForClient("a/b", form)).status).toBe("error");
    expect(workItems.addAdminWorkItem).not.toHaveBeenCalled();
  });

  it("explains that the client's account is gone", async () => {
    workItems.addAdminWorkItem.mockRejectedValueOnce(
      new ClientNotFoundError("ada-uid"),
    );

    expect(await addWorkItemForClient("ada-uid", form)).toEqual({
      status: "error",
      message: "This client's account no longer exists.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks the admin to try again when saving fails", async () => {
    workItems.addAdminWorkItem.mockRejectedValueOnce(new Error("offline"));

    expect(await addWorkItemForClient("ada-uid", form)).toEqual({
      status: "error",
      message: "We couldn't add the item. Please try again.",
    });
  });
});
