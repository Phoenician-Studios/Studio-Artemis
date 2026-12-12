import { maxWorkItemImportRows } from "@/lib/validation/work-item";
import { readSheetRows } from "@/lib/work-items/import/read-sheet-rows";
import {
  checkWorkItemSheetFile,
  WorkItemSheetError,
  workItemSheetMessages,
} from "@/lib/work-items/import/sheet-file";
import { findHeaderRow } from "@/lib/work-items/import/sheet-headers";
import {
  isBlankRow,
  transformRows,
  type TransformedRows,
} from "@/lib/work-items/import/transform-rows";

export type ParsedWorkItemSheet = TransformedRows;

/**
 * Reads an uploaded .csv or .xlsx into import rows and row errors, without
 * storing anything. Throws a WorkItemSheetError when the file as a whole
 * can't be imported.
 */
export const parseWorkItemSheet = async (
  bytes: Uint8Array,
  fileName: string,
): Promise<ParsedWorkItemSheet> => {
  const format = checkWorkItemSheetFile({
    name: fileName,
    size: bytes.byteLength,
  });
  const rows = await readSheetRows(bytes, format);
  const headerIndex = findHeaderRow(rows);
  if (headerIndex === undefined) {
    throw new WorkItemSheetError(workItemSheetMessages.noHeaderRow);
  }

  const itemCount = rows
    .slice(headerIndex + 1)
    .filter((row) => !isBlankRow(row)).length;
  if (itemCount === 0) {
    throw new WorkItemSheetError(workItemSheetMessages.noItems);
  }
  if (itemCount > maxWorkItemImportRows) {
    throw new WorkItemSheetError(workItemSheetMessages.tooManyItems(itemCount));
  }
  return transformRows(rows, headerIndex);
};
