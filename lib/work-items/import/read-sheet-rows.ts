import { unzipSync } from "fflate";
import Papa from "papaparse";
import { readSheet, type CellValue } from "read-excel-file/node";
import {
  WorkItemSheetError,
  workItemSheetMessages,
  type SheetRows,
  type WorkItemSheetFormat,
} from "@/lib/work-items/import/sheet-file";

// A 1 MB .xlsx can unzip to gigabytes. Real work item sheets unzip to a few
// megabytes, so anything that says it is bigger is refused before parsing.
const maxUnzippedXlsxBytes = 25 * 1024 * 1024;

const unreadable = () =>
  new WorkItemSheetError(workItemSheetMessages.unreadable);

// Spreadsheets save line breaks inside a cell as CRLF on Windows.
const withUnixLineBreaks = (text: string) => text.replace(/\r\n?/g, "\n");

const readCsvRows = (bytes: Uint8Array): SheetRows => {
  // TextDecoder drops the byte order mark Excel puts on "CSV UTF-8" files.
  const text = new TextDecoder("utf-8").decode(bytes);
  const { data, errors } = Papa.parse<string[]>(text, {
    skipEmptyLines: false,
  });
  // A quote left open swallows every row after it, so the rows can't be
  // trusted. A one-column sheet has no delimiter to detect, which is fine.
  if (errors.some(({ type }) => type === "Quotes")) throw unreadable();
  return data.map((row) => row.map(withUnixLineBreaks));
};

const unzippedSizeOf = (bytes: Uint8Array) => {
  let total = 0;
  try {
    unzipSync(bytes, {
      filter: ({ originalSize }) => {
        total += originalSize;
        return false;
      },
    });
  } catch {
    throw unreadable();
  }
  return total;
};

// Excel keeps numbers as numbers, so an order of 1 comes back as 1, not "1.0".
const cellText = (cell: CellValue | null): string => {
  if (cell === null) return "";
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell === "boolean") return cell ? "TRUE" : "FALSE";
  return withUnixLineBreaks(String(cell));
};

const readXlsxRows = async (bytes: Uint8Array): Promise<SheetRows> => {
  if (unzippedSizeOf(bytes) > maxUnzippedXlsxBytes) throw unreadable();
  try {
    // Workers are for keeping a browser responsive; on the server they only
    // add a thread per upload.
    const rows = await readSheet(bytes, { worker: false });
    return rows.map((row) => row.map(cellText));
  } catch {
    throw unreadable();
  }
};

/** Every row of a .csv, or of the first worksheet of an .xlsx, as text. */
export const readSheetRows = async (
  bytes: Uint8Array,
  format: WorkItemSheetFormat,
): Promise<SheetRows> =>
  format === "csv" ? readCsvRows(bytes) : readXlsxRows(bytes);
