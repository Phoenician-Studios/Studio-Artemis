// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { WorkItem } from "@/lib/types/models";
import { parseWorkItemSheet } from "@/lib/work-items/import/parse-work-item-sheet";
import { workItemSheetCsv } from "@/lib/work-items/sheet-csv";
import {
  workItemSheetFilename,
  workItemSheetRow,
} from "@/lib/work-items/sheet-export";

const createdAt = new Date("2026-12-01T09:00:00Z");

const workItem = (overrides: Partial<WorkItem> = {}): WorkItem => ({
  id: "item-1",
  uid: "client-uid",
  order: 3,
  priority: "quick_win",
  kind: "feature",
  status: "to_do",
  where: "Home + Services",
  change: "Add the care plan card.",
  doneWhen: "The card links to the plan.",
  source: "portal",
  createdBy: "client-uid",
  createdAt,
  updatedAt: createdAt,
  ...overrides,
});

describe("workItemSheetRow", () => {
  it("writes the cells in the sheet's column order, as labels", () => {
    expect(workItemSheetRow(workItem())).toEqual([
      "3",
      "Quick win",
      "To do",
      "Feature",
      "Home + Services",
      "Add the care plan card.",
      "The card links to the plan.",
    ]);
  });

  it("leaves the done-when cell empty when there is no check", () => {
    expect(workItemSheetRow(workItem({ doneWhen: undefined })).at(-1)).toBe("");
  });

  it("writes every status by its label", () => {
    expect(workItemSheetRow(workItem({ status: "in_review" }))[2]).toBe(
      "Ready for review",
    );
    expect(workItemSheetRow(workItem({ status: "wont_do" }))[2]).toBe(
      "Won't do",
    );
  });

  it("writes rows the importer reads back as the same items", async () => {
    const items = [
      workItem(),
      workItem({
        id: "item-2",
        order: 4,
        priority: "later",
        kind: "bug",
        status: "blocked",
        where: "Contact, footer",
        change: 'Fix the "Send" button.\nIt wraps on phones.',
        doneWhen: undefined,
      }),
      workItem({
        id: "item-3",
        order: 5,
        priority: "next",
        kind: "content",
        status: "wont_do",
        where: "Blog",
        change: "=Swap the date format.",
      }),
    ];
    const csv = workItemSheetCsv(items.map(workItemSheetRow));

    const { rows, errors } = await parseWorkItemSheet(
      new TextEncoder().encode(csv),
      "export.csv",
    );

    expect(errors).toEqual([]);
    expect(rows).toEqual(
      items.map(
        ({ order, priority, status, kind, where, change, doneWhen }) => ({
          order,
          priority,
          status,
          kind,
          where,
          change,
          doneWhen,
        }),
      ),
    );
  });
});

describe("workItemSheetFilename", () => {
  const today = new Date("2026-12-12T23:30:00Z");

  it("names the file after the day it was downloaded", () => {
    expect(workItemSheetFilename(today)).toBe("work-items-2026-12-12.csv");
  });

  it("adds a slug of the client's name", () => {
    expect(workItemSheetFilename(today, "SES Électric & Sons")).toBe(
      "work-items-ses-electric-sons-2026-12-12.csv",
    );
  });

  it("leaves out a name with nothing to slug", () => {
    expect(workItemSheetFilename(today, " ☺ ")).toBe(
      "work-items-2026-12-12.csv",
    );
  });
});
