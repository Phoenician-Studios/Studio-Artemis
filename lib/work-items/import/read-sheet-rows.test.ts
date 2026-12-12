// @vitest-environment node
import { strToU8, zipSync } from "fflate";
import writeXlsxFile from "write-excel-file/node";
import { describe, expect, it } from "vitest";
import { readSheetRows } from "@/lib/work-items/import/read-sheet-rows";
import { WorkItemSheetError } from "@/lib/work-items/import/sheet-file";
import {
  buildClientSheetXlsx,
  readWorkItemFixture,
} from "@/tests/fixtures/work-items/client-sheet-xlsx";

const csv = (text: string) => new TextEncoder().encode(text);

const unreadable = new WorkItemSheetError(
  "We couldn't read that file. Save it again as .csv or .xlsx and retry.",
);

describe("readSheetRows from a CSV", () => {
  it("keeps quoted commas, quotes and line breaks inside one cell", async () => {
    const rows = await readSheetRows(
      csv('Where,Exact change\nHome,"Say ""hi"", then\nwave."\n'),
      "csv",
    );

    expect(rows[1]).toEqual(["Home", 'Say "hi", then\nwave.']);
  });

  it("reads Excel's CSV UTF-8 export: a byte order mark and CRLF", async () => {
    const rows = await readSheetRows(
      readWorkItemFixture("client-sheet.csv"),
      "csv",
    );

    expect(rows[0]?.[0]).toBe(
      "ACME PLUMBING / Developer assignments • Work top to bottom.",
    );
    expect(rows[1]).toEqual([
      "Order",
      "Priority",
      "Status",
      "Where",
      "Exact change",
      "Done when / dependency",
    ]);
    expect(rows[6]?.[4]).toBe(
      "Add a second care plan card.\nShow the monthly price, and list what's included.",
    );
  });

  it("reads semicolon-separated sheets from European Excel", async () => {
    const rows = await readSheetRows(
      csv(
        "Where;Exact change;Done when\nHome;Swap the photo, please.;\nAbout;Fix the typo.;Soon\n",
      ),
      "csv",
    );

    expect(rows[1]).toEqual(["Home", "Swap the photo, please.", ""]);
  });

  it("refuses a CSV whose quote is never closed", async () => {
    await expect(
      readSheetRows(csv('Where,Exact change\nHome,"Never closed\n'), "csv"),
    ).rejects.toThrow(unreadable);
  });
});

describe("readSheetRows from an XLSX", () => {
  it("reads the first worksheet, with whole numbers as plain text", async () => {
    const rows = await readSheetRows(await buildClientSheetXlsx(), "xlsx");

    expect(rows[1]?.[3]).toBe("Where");
    expect(rows[2]?.slice(0, 4)).toEqual([
      "1",
      "Quick win",
      "To do",
      "Home + Services",
    ]);
    expect(rows.flat()).not.toContain("Ignore");
  });

  it("writes dates, decimals and booleans the way the sheet shows them", async () => {
    const workbook = await writeXlsxFile([
      [
        { value: new Date(Date.UTC(2026, 11, 1)), format: "yyyy-mm-dd" },
        1.5,
        true,
      ],
    ]).toBuffer();

    expect(await readSheetRows(workbook, "xlsx")).toEqual([
      ["2026-12-01", "1.5", "TRUE"],
    ]);
  });

  it("refuses a file that isn't a workbook", async () => {
    await expect(
      readSheetRows(csv("Where,Exact change\n"), "xlsx"),
    ).rejects.toThrow(unreadable);
  });

  it("refuses a workbook that unzips to far more than a sheet needs", async () => {
    const bomb = zipSync({
      "xl/worksheets/sheet1.xml": strToU8("0".repeat(26 * 1024 * 1024)),
    });

    await expect(readSheetRows(bomb, "xlsx")).rejects.toThrow(unreadable);
  });
});
