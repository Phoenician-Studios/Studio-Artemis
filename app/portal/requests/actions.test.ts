// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addWorkItem, importWorkItems, previewWorkItemImport } from "./actions";

const workItems = vi.hoisted(() => ({
  addClientWorkItem: vi.fn(),
  importWorkItems: vi.fn(),
}));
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
    expect(requireUser).toHaveBeenCalledWith("/portal/requests?tab=changes");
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

describe("previewWorkItemImport", () => {
  const upload = (file: File) => {
    const formData = new FormData();
    formData.set("file", file);
    return formData;
  };

  it("parses the sheet without storing anything", async () => {
    const file = new File(
      ["Where,Exact change,Status\nHome,Swap the photo.,Done\n"],
      "list.csv",
    );

    expect(await previewWorkItemImport(upload(file))).toEqual({
      status: "success",
      rows: [
        {
          order: undefined,
          priority: "next",
          status: "done",
          kind: "other",
          where: "Home",
          change: "Swap the photo.",
          doneWhen: undefined,
        },
      ],
      errors: [],
      skipped: 0,
    });
    expect(requireUser).toHaveBeenCalledWith("/portal/requests?tab=changes");
    expect(workItems.importWorkItems).not.toHaveBeenCalled();
  });

  it("refuses other file types and oversized files before reading them", async () => {
    const tooLarge = new File(["x"], "list.csv");
    Object.defineProperty(tooLarge, "size", { value: 1024 * 1024 + 1 });
    const readSpy = vi.spyOn(tooLarge, "arrayBuffer");

    expect(
      await previewWorkItemImport(upload(new File(["x"], "list.pdf"))),
    ).toEqual({ status: "error", message: "Choose a .csv or .xlsx file." });
    expect(await previewWorkItemImport(upload(tooLarge))).toEqual({
      status: "error",
      message: "That file is over 1 MB. Split it into smaller sheets.",
    });
    expect(readSpy).not.toHaveBeenCalled();
  });

  it("asks for a file when none was sent", async () => {
    expect(await previewWorkItemImport(new FormData())).toEqual({
      status: "error",
      message: "Choose a .csv or .xlsx file.",
    });
  });

  it("explains a sheet it can't import", async () => {
    const file = new File(["Page,Task\nHome,Swap.\n"], "list.csv");

    expect(await previewWorkItemImport(upload(file))).toEqual({
      status: "error",
      message:
        "We couldn't find the header row. Put Where and Exact change headers in one of the first 10 rows.",
    });
  });

  it("asks for a session before reading the file", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(previewWorkItemImport(new FormData())).rejects.toThrow(
      "NEXT_REDIRECT",
    );
  });
});

describe("importWorkItems", () => {
  const rows = [
    {
      order: 1,
      priority: "quick_win",
      status: "done",
      kind: "bug",
      where: " Header ",
      change: "Fix the phone link.",
      doneWhen: "",
    },
  ];

  it("imports the rows into the client's own list and refreshes it", async () => {
    workItems.importWorkItems.mockResolvedValue([{ id: "wi_1" }]);

    expect(await importWorkItems(rows)).toEqual({
      status: "success",
      imported: 1,
    });
    expect(workItems.importWorkItems).toHaveBeenCalledWith({
      createdBy: "client-uid",
      clientUid: "client-uid",
      byAdmin: false,
      rows: [
        {
          order: 1,
          priority: "quick_win",
          status: "done",
          kind: "bug",
          where: "Header",
          change: "Fix the phone link.",
        },
      ],
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("checks the rows again instead of trusting the browser's copy", async () => {
    expect(await importWorkItems([{ ...rows[0], priority: "urgent" }])).toEqual(
      {
        status: "error",
        message: "Those rows aren't valid any more. Preview the file again.",
      },
    );
    expect(await importWorkItems([])).toEqual({
      status: "error",
      message: "Those rows aren't valid any more. Preview the file again.",
    });
    expect(workItems.importWorkItems).not.toHaveBeenCalled();
  });

  it("asks for a session before importing", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(importWorkItems(rows)).rejects.toThrow("NEXT_REDIRECT");
    expect(workItems.importWorkItems).not.toHaveBeenCalled();
  });

  it("asks the client to try again when importing fails", async () => {
    workItems.importWorkItems.mockRejectedValue(new Error("offline"));

    expect(await importWorkItems(rows)).toEqual({
      status: "error",
      message: "We couldn't import the items. Please try again.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
