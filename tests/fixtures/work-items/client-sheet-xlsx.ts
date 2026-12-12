import { readFileSync } from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import writeXlsxFile, { type Row } from "write-excel-file/node";

// Playwright loads specs as CommonJS, where import.meta isn't allowed.
export const workItemFixturePath = (name: string) => path.join(__dirname, name);

export const readWorkItemFixture = (name: string) =>
  readFileSync(workItemFixturePath(name));

// Excel stores numbers as numbers, so the Order column ("01") goes in as 1,
// the way a client's own workbook would hold it.
const asExcelCell = (cell: string, columnIndex: number) => {
  if (cell === "") return null;
  if (columnIndex === 0 && /^\d+$/.test(cell)) return Number(cell);
  return cell.replace(/\r\n/g, "\n");
};

const clientSheetRows = (): Row[] => {
  const csv = readWorkItemFixture("client-sheet.csv").toString("utf8");
  const { data } = Papa.parse<string[]>(csv.replace(/^\uFEFF/, ""), {
    skipEmptyLines: true,
  });
  return data.map((row) => row.map(asExcelCell));
};

/**
 * The client sheet fixture as an Excel workbook, with a second worksheet the
 * importer should ignore. Built on demand so no binary sits in the repo.
 */
export const xlsxMimeType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const buildClientSheetXlsx = (): Promise<Buffer> =>
  writeXlsxFile([
    { sheet: "Assignments", data: clientSheetRows() },
    {
      sheet: "Notes",
      data: [
        ["Where", "Exact change"],
        ["Ignore", "Me"],
      ],
    },
  ]).toBuffer();
