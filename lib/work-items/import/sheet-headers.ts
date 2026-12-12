import {
  workItemSheetColumns,
  type WorkItemSheetField,
} from "@/lib/work-items/sheet-columns";
import type { SheetRows } from "@/lib/work-items/import/sheet-file";

export type ColumnIndexes = Partial<Record<WorkItemSheetField, number>>;

// The header row may sit under a title banner, but not far under it.
const headerSearchDepth = 10;

// "Done when / dependency", "DONE WHEN - DEPENDENCY" and "done  when" match
// once case, punctuation and spacing go. "#" means number, so it survives.
export const normalizeHeader = (text: string) =>
  text
    .toLowerCase()
    .replace(/#/g, " number ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const fieldsByHeader = new Map(
  workItemSheetColumns.flatMap(({ field, header, aliases }) =>
    [header, ...aliases].map((name) => [normalizeHeader(name), field] as const),
  ),
);

/** Which column holds each field. Unknown columns are left out. */
export const mapHeaders = (headerRow: readonly string[]): ColumnIndexes => {
  const indexes: ColumnIndexes = {};
  headerRow.forEach((cell, index) => {
    const field = fieldsByHeader.get(normalizeHeader(cell));
    // A repeated header keeps its first column, the way people read a sheet.
    if (field && indexes[field] === undefined) indexes[field] = index;
  });
  return indexes;
};

const isHeaderRow = (row: readonly string[]) => {
  const indexes = mapHeaders(row);
  return indexes.where !== undefined && indexes.change !== undefined;
};

/** The index of the first row with Where and Exact change headers. */
export const findHeaderRow = (rows: SheetRows): number | undefined => {
  const index = rows.slice(0, headerSearchDepth).findIndex(isHeaderRow);
  return index === -1 ? undefined : index;
};
