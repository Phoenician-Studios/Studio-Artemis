// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addWorkItem } from "./actions";

const workItems = vi.hoisted(() => ({ addClientWorkItem: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/work-item-service", () => ({
  getWorkItemService: () => workItems,
}));
vi.mock("next/cache", () => ({ refresh }));

const input = {
  kind: "bug",
  priority: "quick_win",
  where: " Header + footer ",
  change: "Fix the phone link.",
  doneWhen: "",
};

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({
    uid: "client-uid",
    email: "ada@example.com",
    name: "Ada",
    isAdmin: false,
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("addWorkItem", () => {
  it("adds the item to the signed-in client's list and refreshes it", async () => {
    workItems.addClientWorkItem.mockResolvedValue({ id: "wi_1" });

    expect(await addWorkItem(input)).toEqual({ status: "success" });
    expect(requireUser).toHaveBeenCalledWith("/portal/work-items");
    expect(workItems.addClientWorkItem).toHaveBeenCalledWith("client-uid", {
      kind: "bug",
      priority: "quick_win",
      where: "Header + footer",
      change: "Fix the phone link.",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("never lets a client set the status", async () => {
    workItems.addClientWorkItem.mockResolvedValue({ id: "wi_1" });

    await addWorkItem({ ...input, status: "done" });

    expect(workItems.addClientWorkItem).toHaveBeenCalledWith(
      "client-uid",
      expect.not.objectContaining({ status: expect.anything() }),
    );
  });

  it("asks for a session before reading the input", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(addWorkItem(input)).rejects.toThrow("NEXT_REDIRECT");
    expect(workItems.addClientWorkItem).not.toHaveBeenCalled();
  });

  it("explains invalid input without storing anything", async () => {
    expect(await addWorkItem({ ...input, change: " " })).toEqual({
      status: "error",
      message: "Describe the change.",
    });
    expect(workItems.addClientWorkItem).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks the client to try again when saving fails", async () => {
    workItems.addClientWorkItem.mockRejectedValue(new Error("offline"));

    expect(await addWorkItem(input)).toEqual({
      status: "error",
      message: "We couldn't add the item. Please try again.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
