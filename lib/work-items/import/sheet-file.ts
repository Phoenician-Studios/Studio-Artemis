import { maxWorkItemImportRows } from "@/lib/validation/work-item";

// Client-safe: the dialog runs the same checks before it uploads anything.

export const maxWorkItemSheetBytes = 1024 * 1024;
export const maxWorkItemSheetSizeLabel = "1 MB";

export const workItemSheetExtensions = [".csv", ".xlsx"] as const;

export type WorkItemSheetFormat = "csv" | "xlsx";

// Every cell as text, row by row, the way the sheet shows them.
export type SheetRows = readonly (readonly string[])[];

/** A problem with the whole file, worded for the person who uploaded it. */
export class WorkItemSheetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkItemSheetError";
  }
}

export const workItemSheetMessages = {
  wrongType: "Choose a .csv or .xlsx file.",
  tooLarge: `That file is over ${maxWorkItemSheetSizeLabel}. Split it into smaller sheets.`,
  empty: "That file is empty.",
  unreadable:
    "We couldn't read that file. Save it again as .csv or .xlsx and retry.",
  noHeaderRow:
    "We couldn't find the header row. Put Where and Exact change headers in one of the first 10 rows.",
  noItems: "There are no items under the header row.",
  tooManyItems: (count: number) =>
    `That sheet has ${count.toLocaleString("en-US")} items. Import up to ${maxWorkItemImportRows} at a time.`,
} as const;

export const workItemSheetFormatOf = (
  fileName: string,
): WorkItemSheetFormat | undefined => {
  const name = fileName.trim().toLowerCase();
  if (name.endsWith(".csv")) return "csv";
  if (name.endsWith(".xlsx")) return "xlsx";
  return undefined;
};

type SheetFile = { name: string; size: number };

/** Why a file can't be imported, judged by its name and size alone. */
export const workItemSheetFileProblem = ({
  name,
  size,
}: SheetFile): string | undefined => {
  if (!workItemSheetFormatOf(name)) return workItemSheetMessages.wrongType;
  if (size > maxWorkItemSheetBytes) return workItemSheetMessages.tooLarge;
  if (size === 0) return workItemSheetMessages.empty;
  return undefined;
};

// Runs before the file is read, so an oversized upload is never parsed.
export const checkWorkItemSheetFile = (
  file: SheetFile,
): WorkItemSheetFormat => {
  const format = workItemSheetFormatOf(file.name);
  if (!format) throw new WorkItemSheetError(workItemSheetMessages.wrongType);
  const problem = workItemSheetFileProblem(file);
  if (problem) throw new WorkItemSheetError(problem);
  return format;
};
