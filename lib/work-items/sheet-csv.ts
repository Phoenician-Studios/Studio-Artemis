import Papa from "papaparse";
import { workItemSheetHeaders } from "@/lib/work-items/sheet-columns";

// Excel reads a CSV as UTF-8 only when it starts with a byte order mark.
const byteOrderMark = "\uFEFF";

// Papa Parse's default escape (a leading quote before =, +, -, @, tab or
// CR), plus text that already starts with a quote the importer would strip,
// so every cell reads back exactly as written.
const formulaLike = /^([=+\-@\t\r]|'[=+\-@'])/;

/**
 * A work item sheet as CSV: the header row, then one row per item, in the
 * column order of workItemSheetColumns. Cells starting with =, +, - or @
 * are escaped so a spreadsheet app never runs them as formulas.
 */
export const workItemSheetCsv = (
  rows: readonly (readonly string[])[] = [],
): string =>
  byteOrderMark +
  Papa.unparse([workItemSheetHeaders, ...rows], {
    newline: "\r\n",
    escapeFormulae: formulaLike,
  });
