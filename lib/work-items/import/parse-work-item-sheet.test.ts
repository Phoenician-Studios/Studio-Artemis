// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseWorkItemSheet } from "@/lib/work-items/import/parse-work-item-sheet";
import { WorkItemSheetError } from "@/lib/work-items/import/sheet-file";
import {
  buildClientSheetXlsx,
  readWorkItemFixture,
} from "@/tests/fixtures/work-items/client-sheet-xlsx";

const csv = (text: string) => new TextEncoder().encode(text);

const clientSheetRows = [
  {
    order: 1,
    priority: "quick_win",
    status: "to_do",
    kind: "other",
    where: "Home + Services",
    change:
      'Replace the hero headline with "Same-day repairs, no call-out fee." Keep the subhead, but cut it to one line.',
    doneWhen: "The headline matches the approved copy on desktop and phones.",
  },
  {
    order: 2,
    priority: "quick_win",
    status: "in_progress",
    kind: "other",
    where: "Header + footer",
    change:
      "Make the phone number tappable on phones. Use the main line, not the after-hours one.",
    doneWhen: "Tapping the number starts a call on iOS and Android.",
  },
  {
    order: 3,
    priority: "next",
    status: "done",
    kind: "other",
    where: "Contact",
    change:
      'Add a "Preferred time" field to the form, with morning, afternoon and evening options.',
    doneWhen: "Waiting on the office's final list of time slots.",
  },
  {
    order: 4,
    priority: "later",
    status: "to_do",
    kind: "other",
    where: "Pricing",
    change:
      "Add a second care plan card.\nShow the monthly price, and list what's included.",
    doneWhen: undefined,
  },
];

const sheetError = (message: string) => new WorkItemSheetError(message);

describe("parseWorkItemSheet", () => {
  it("imports the client's CSV under its title banner", async () => {
    expect(
      await parseWorkItemSheet(
        readWorkItemFixture("client-sheet.csv"),
        "assignments.csv",
      ),
    ).toEqual({ rows: clientSheetRows, errors: [], skipped: 1 });
  });

  it("imports the same sheet saved as an Excel workbook", async () => {
    expect(
      await parseWorkItemSheet(
        await buildClientSheetXlsx(),
        "Assignments.XLSX",
      ),
    ).toEqual({ rows: clientSheetRows, errors: [], skipped: 1 });
  });

  it("reads other names for the columns and ignores the rest", async () => {
    const { rows, errors } = await parseWorkItemSheet(
      readWorkItemFixture("alias-headers.csv"),
      "requests.csv",
    );

    expect(errors).toEqual([]);
    expect(rows).toEqual([
      {
        order: undefined,
        priority: "next",
        status: "to_do",
        kind: "feature",
        where: "Blog",
        change: "Add an author box under each post.",
        doneWhen: "The author's name and photo show on every post.",
      },
      {
        order: undefined,
        priority: "next",
        status: "to_do",
        kind: "bug",
        where: "About",
        change: "Fix the typo in the team section.",
        doneWhen: undefined,
      },
    ]);
  });

  it("keeps the good rows and explains the bad ones", async () => {
    const { rows, errors } = await parseWorkItemSheet(
      readWorkItemFixture("bad-rows.csv"),
      "bad.csv",
    );

    expect(rows.map(({ where }) => where)).toEqual(["Footer"]);
    expect(errors.map(({ message }) => message)).toEqual([
      "Row 2: Priority 'Urgent' isn't one of Quick win, Next, Later.",
      "Row 3: Status 'Started' isn't one of To do, In progress, Blocked, Ready for review, Done, Won't do.",
      "Row 4: Where is blank.",
      "Row 5: Order 'x' isn't a whole number from 1.",
    ]);
  });

  it("checks the file name and size before reading", async () => {
    await expect(
      parseWorkItemSheet(csv("Where,Exact change\nHome,Swap.\n"), "list.txt"),
    ).rejects.toThrow(sheetError("Choose a .csv or .xlsx file."));
    await expect(
      parseWorkItemSheet(new Uint8Array(1024 * 1024 + 1).fill(44), "list.csv"),
    ).rejects.toThrow(
      sheetError("That file is over 1 MB. Split it into smaller sheets."),
    );
  });

  it("says when there's no header row", async () => {
    await expect(
      parseWorkItemSheet(csv("Page,Task\nHome,Swap.\n"), "list.csv"),
    ).rejects.toThrow(
      sheetError(
        "We couldn't find the header row. Put Where and Exact change headers in one of the first 10 rows.",
      ),
    );
  });

  it("says when there are no items under the header", async () => {
    await expect(
      parseWorkItemSheet(csv("Where,Exact change\n,\n\n"), "list.csv"),
    ).rejects.toThrow(sheetError("There are no items under the header row."));
  });

  it("takes up to 500 items at a time", async () => {
    const sheet = (count: number) =>
      csv(
        [
          "Where,Exact change",
          ...Array.from({ length: count }, (_, index) => `Page ${index},Fix.`),
        ].join("\n"),
      );

    expect(
      (await parseWorkItemSheet(sheet(500), "list.csv")).rows,
    ).toHaveLength(500);
    await expect(parseWorkItemSheet(sheet(501), "list.csv")).rejects.toThrow(
      sheetError("That sheet has 501 items. Import up to 500 at a time."),
    );
  });
});
