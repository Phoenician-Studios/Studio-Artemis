import { describe, expect, it } from "vitest";
import type { WorkItemData } from "@/lib/types/models";
import {
  adminWorkItemInputSchema,
  maxWorkItemImportRows,
  workItemImportRowSchema,
  workItemImportRowsSchema,
  workItemInputSchema,
  workItemEditSchema,
  workItemFiltersSchema,
  workItemSchema,
  workItemStatusChangeSchema,
  workItemUpdateSchema,
} from "@/lib/validation/work-item";

const itemData: WorkItemData = {
  uid: "client-uid",
  order: 1,
  priority: "quick_win",
  kind: "content",
  status: "to_do",
  where: "Home + Services",
  change: "Swap the hero photo for the new crew shot.",
  source: "portal",
  createdBy: "client-uid",
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
};

describe("workItemSchema", () => {
  it("accepts a stored item", () => {
    expect(workItemSchema.parse(itemData)).toEqual(itemData);
  });

  it("keeps the optional done-when check and import id", () => {
    const imported = {
      ...itemData,
      source: "import",
      importId: "import-1",
      doneWhen: "New photo shows on phones.",
    };

    expect(workItemSchema.parse(imported)).toEqual(imported);
  });

  it("needs an order of at least one", () => {
    expect(workItemSchema.safeParse({ ...itemData, order: 0 }).success).toBe(
      false,
    );
    expect(workItemSchema.safeParse({ ...itemData, order: 1.5 }).success).toBe(
      false,
    );
  });

  it("rejects unknown enum ids", () => {
    expect(
      workItemSchema.safeParse({ ...itemData, status: "ready" }).success,
    ).toBe(false);
  });

  it("caps where at 120 characters and change at 2000", () => {
    expect(
      workItemSchema.safeParse({ ...itemData, where: "x".repeat(121) }).success,
    ).toBe(false);
    expect(
      workItemSchema.safeParse({ ...itemData, change: "x".repeat(2001) })
        .success,
    ).toBe(false);
  });
});

describe("workItemInputSchema", () => {
  const input = {
    where: "  Header + footer ",
    change: " Add the phone number. ",
    doneWhen: " Number is tappable on phones. ",
    kind: "feature",
    priority: "next",
  };

  it("trims the text fields", () => {
    expect(workItemInputSchema.parse(input)).toEqual({
      where: "Header + footer",
      change: "Add the phone number.",
      doneWhen: "Number is tappable on phones.",
      kind: "feature",
      priority: "next",
    });
  });

  it("drops a blank done-when check", () => {
    const parsed = workItemInputSchema.parse({ ...input, doneWhen: "   " });

    expect(parsed.doneWhen).toBeUndefined();
  });

  it("needs where and change", () => {
    expect(
      workItemInputSchema.safeParse({ ...input, where: " " }).success,
    ).toBe(false);
    expect(
      workItemInputSchema.safeParse({ ...input, change: "" }).success,
    ).toBe(false);
  });

  it("caps the done-when check at 1000 characters", () => {
    expect(
      workItemInputSchema.safeParse({ ...input, doneWhen: "x".repeat(1001) })
        .success,
    ).toBe(false);
  });

  it("explains each problem in words a client can act on", () => {
    const result = workItemInputSchema.safeParse({
      where: " ",
      change: "",
      doneWhen: "x".repeat(1001),
      kind: "wish",
    });

    expect(result.error?.flatten().fieldErrors).toEqual({
      where: ["Say where on your site this goes."],
      change: ["Describe the change."],
      doneWhen: ["Use 1,000 characters or fewer."],
      kind: ["Choose a type."],
      priority: ["Choose a priority."],
    });
  });

  it("names the limit when where or change runs long", () => {
    const result = workItemInputSchema.safeParse({
      ...input,
      where: "x".repeat(121),
      change: "x".repeat(2001),
    });

    expect(result.error?.flatten().fieldErrors).toEqual({
      where: ["Use 120 characters or fewer."],
      change: ["Use 2,000 characters or fewer."],
    });
  });

  it("ignores a status a client sends", () => {
    expect(
      workItemInputSchema.parse({ ...input, status: "done" }),
    ).not.toHaveProperty("status");
  });
});

describe("adminWorkItemInputSchema", () => {
  const input = {
    where: "Pricing",
    change: "Add the care plan.",
    kind: "feature",
    priority: "later",
  };

  it("starts a new item as to do unless the admin picks a status", () => {
    expect(adminWorkItemInputSchema.parse(input).status).toBe("to_do");
    expect(
      adminWorkItemInputSchema.parse({ ...input, status: "in_progress" })
        .status,
    ).toBe("in_progress");
  });

  it("dates the item today unless the admin back-fills an earlier day", () => {
    expect(adminWorkItemInputSchema.parse(input).createdAt).toBeUndefined();
    expect(
      adminWorkItemInputSchema.parse({ ...input, createdAt: "2025-03-14" })
        .createdAt,
    ).toEqual(new Date("2025-03-14T00:00:00.000Z"));
  });

  it("refuses a date in the future or a blank one", () => {
    expect(
      adminWorkItemInputSchema.safeParse({ ...input, createdAt: "2999-01-01" })
        .error?.issues[0]?.message,
    ).toBe("Pick today or an earlier day.");
    expect(
      adminWorkItemInputSchema.safeParse({ ...input, createdAt: "" }).success,
    ).toBe(false);
  });
});

describe("workItemUpdateSchema", () => {
  it("accepts any one field", () => {
    expect(workItemUpdateSchema.parse({ status: "done" })).toEqual({
      status: "done",
    });
    expect(workItemUpdateSchema.parse({ order: 3 })).toEqual({ order: 3 });
    const createdAt = new Date("2025-03-14T00:00:00.000Z");
    expect(workItemUpdateSchema.parse({ createdAt })).toEqual({ createdAt });
  });

  it("needs at least one field", () => {
    expect(workItemUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("trims text and turns a blank done-when check into a clear", () => {
    expect(
      workItemUpdateSchema.parse({ where: " Blog ", doneWhen: " " }),
    ).toEqual({ where: "Blog", doneWhen: null });
  });

  it("rejects blank where and change", () => {
    expect(workItemUpdateSchema.safeParse({ where: " " }).success).toBe(false);
    expect(workItemUpdateSchema.safeParse({ change: "" }).success).toBe(false);
  });

  it("rejects an order below one", () => {
    expect(workItemUpdateSchema.safeParse({ order: 0 }).success).toBe(false);
  });
});

describe("workItemStatusChangeSchema", () => {
  it("accepts a known status and nothing else", () => {
    expect(workItemStatusChangeSchema.parse({ status: "blocked" })).toEqual({
      status: "blocked",
    });
    expect(
      workItemStatusChangeSchema.safeParse({ status: "ready" }).success,
    ).toBe(false);
  });
});

describe("workItemEditSchema", () => {
  const form = {
    where: " Pricing ",
    change: "Add the care plan.",
    doneWhen: "",
    kind: "feature",
    priority: "later",
    status: "in_review",
    order: " 4 ",
    createdAt: "2025-03-14",
  };

  it("reads the order the admin typed and clears a blank done-when check", () => {
    expect(workItemEditSchema.parse(form)).toEqual({
      where: "Pricing",
      change: "Add the care plan.",
      doneWhen: null,
      kind: "feature",
      priority: "later",
      status: "in_review",
      order: 4,
      createdAt: new Date("2025-03-14T00:00:00.000Z"),
    });
  });

  it("needs a date that isn't in the future", () => {
    expect(
      workItemEditSchema.safeParse({ ...form, createdAt: undefined }).error
        ?.issues[0]?.message,
    ).toBe("Enter a date, like 2026-03-14.");
    expect(
      workItemEditSchema.safeParse({ ...form, createdAt: "2999-01-01" }).error
        ?.issues[0]?.message,
    ).toBe("Pick today or an earlier day.");
  });

  // Keeps a billed item on the client its payment request bills.
  it("drops a client sent with the form, so an edit can't move the item", () => {
    expect(
      workItemEditSchema.parse({ ...form, uid: "grace" }),
    ).not.toHaveProperty("uid");
  });

  it.each(["", "0", "2.5", "two"])("rejects the order %j", (order) => {
    const result = workItemEditSchema.safeParse({ ...form, order });

    expect(result.error?.flatten().fieldErrors.order).toEqual([
      "Enter a whole number from 1, like 3.",
    ]);
  });

  it("needs a status", () => {
    expect(
      workItemEditSchema.safeParse({ ...form, status: undefined }).error
        ?.issues[0]?.message,
    ).toBe("Choose a status.");
  });
});

describe("workItemFiltersSchema", () => {
  it("shows every client's open items by default", () => {
    expect(workItemFiltersSchema.parse({})).toEqual({ status: "open" });
  });

  it("reads a client and a status from the URL", () => {
    expect(
      workItemFiltersSchema.parse({ client: "ada", status: "done" }),
    ).toEqual({ client: "ada", status: "done" });
    expect(workItemFiltersSchema.parse({ status: "all" }).status).toBe("all");
  });

  it("ignores values that aren't a client id or a status", () => {
    expect(
      workItemFiltersSchema.parse({ client: "a/b", status: "archived" }),
    ).toEqual({ status: "open" });
    expect(
      workItemFiltersSchema.parse({ client: ["a", "b"], status: ["done"] }),
    ).toEqual({ status: "open" });
  });
});

describe("workItemImportRowSchema", () => {
  const row = {
    priority: "quick_win",
    kind: "other",
    status: "in_review",
    where: " Contact ",
    change: "Fix the form's error message.",
    doneWhen: "",
  };

  it("accepts a row without an order and drops a blank done-when", () => {
    expect(workItemImportRowSchema.parse(row)).toEqual({
      priority: "quick_win",
      kind: "other",
      status: "in_review",
      where: "Contact",
      change: "Fix the form's error message.",
    });
  });

  it("keeps a row's order", () => {
    expect(workItemImportRowSchema.parse({ ...row, order: 4 }).order).toBe(4);
  });

  it("limits an import to 500 rows", () => {
    expect(maxWorkItemImportRows).toBe(500);
    const rows = Array.from({ length: maxWorkItemImportRows + 1 }, () => row);

    expect(workItemImportRowsSchema.safeParse(rows).success).toBe(false);
    expect(workItemImportRowsSchema.safeParse(rows.slice(1)).success).toBe(
      true,
    );
  });
});
