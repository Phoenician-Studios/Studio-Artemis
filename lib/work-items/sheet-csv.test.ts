// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseWorkItemSheet } from "@/lib/work-items/import/parse-work-item-sheet";
import { workItemSheetCsv } from "@/lib/work-items/sheet-csv";

const header =
  "Order,Priority,Status,Type,Where,Exact change,Done when / dependency";

describe("workItemSheetCsv", () => {
  it("writes the template: a byte order mark and the header row", () => {
    expect(workItemSheetCsv()).toBe(`\uFEFF${header}`);
  });

  it("quotes cells with commas, quotes and line breaks", () => {
    expect(
      workItemSheetCsv([
        ["1", "Next", "To do", "Bug", "Home", 'Say "hi",\nthen wave.', ""],
      ]),
    ).toBe(
      `\uFEFF${header}\r\n1,Next,To do,Bug,Home,"Say ""hi"",\nthen wave.",`,
    );
  });

  it("keeps a spreadsheet app from running a cell as a formula", () => {
    expect(
      workItemSheetCsv([
        ["1", "Next", "To do", "Bug", "Home", "=HYPERLINK()", ""],
      ]),
    ).toContain(`"'=HYPERLINK()"`);
  });

  it("escapes a leading quote that the importer would otherwise drop", () => {
    expect(
      workItemSheetCsv([
        ["1", "Next", "To do", "Bug", "'@studio", "'Home'", ""],
      ]),
    ).toContain(`"''@studio",'Home',`);
  });

  it("reads back text that already starts with a quote", async () => {
    const csv = workItemSheetCsv([
      ["1", "Next", "To do", "Bug", "'@studio", "''Swap it.", "'=A1"],
    ]);

    const { rows } = await parseWorkItemSheet(
      new TextEncoder().encode(csv),
      "export.csv",
    );

    expect(rows[0]).toMatchObject({
      where: "'@studio",
      change: "''Swap it.",
      doneWhen: "'=A1",
    });
  });

  it("writes rows the importer reads back", async () => {
    const csv = workItemSheetCsv([
      ["2", "Quick win", "Done", "Content", "Blog", "Fix the date.", "Soon"],
    ]);

    const { rows } = await parseWorkItemSheet(
      new TextEncoder().encode(csv),
      "export.csv",
    );

    expect(rows).toEqual([
      {
        order: 2,
        priority: "quick_win",
        status: "done",
        kind: "content",
        where: "Blog",
        change: "Fix the date.",
        doneWhen: "Soon",
      },
    ]);
  });
});
