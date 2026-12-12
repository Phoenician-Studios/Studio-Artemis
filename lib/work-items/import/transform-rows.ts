import type { z } from "zod";
import type { ProjectOption } from "@/lib/content/project-request-options";
import {
  workItemKindFromText,
  workItemKindOptions,
  workItemPriorityFromText,
  workItemPriorityOptions,
  workItemStatusFromText,
  workItemStatusOptions,
} from "@/lib/content/work-item-labels";
import type { WorkItemImportRow } from "@/lib/types/models";
import { workItemImportRowSchema } from "@/lib/validation/work-item";
import {
  mapHeaders,
  type ColumnIndexes,
} from "@/lib/work-items/import/sheet-headers";
import type { SheetRows } from "@/lib/work-items/import/sheet-file";
import {
  isWorkItemSheetField,
  workItemSheetHeader,
  type WorkItemSheetField,
} from "@/lib/work-items/sheet-columns";

export type SheetRowError = {
  // The row number the spreadsheet app shows, counting from 1.
  row: number;
  message: string;
};

export type TransformedRows = {
  rows: WorkItemImportRow[];
  errors: SheetRowError[];
  // Blank rows between items, left out.
  skipped: number;
};

type RowCells = Record<WorkItemSheetField, string>;

type ChoiceColumn<Id extends string> = {
  field: "priority" | "status" | "kind";
  options: readonly ProjectOption<Id>[];
  fromText: (text: string) => Id | undefined;
  // What an empty cell means.
  fallback: Id;
};

const priorityColumn: ChoiceColumn<WorkItemImportRow["priority"]> = {
  field: "priority",
  options: workItemPriorityOptions,
  fromText: workItemPriorityFromText,
  fallback: "next",
};

const statusColumn: ChoiceColumn<WorkItemImportRow["status"]> = {
  field: "status",
  options: workItemStatusOptions,
  fromText: workItemStatusFromText,
  fallback: "to_do",
};

const kindColumn: ChoiceColumn<WorkItemImportRow["kind"]> = {
  field: "kind",
  options: workItemKindOptions,
  fromText: workItemKindFromText,
  fallback: "other",
};

export const isBlankRow = (row: readonly string[]) =>
  row.every((cell) => cell.trim() === "");

// workItemSheetCsv puts a quote before text a spreadsheet app would run as a
// formula, and before text that already starts with such a quote, so an
// exported sheet re-imports as the text it was written from.
const formulaEscape = /^'(?=[=+\-@'])/;

const cellsOf = (row: readonly string[], indexes: ColumnIndexes): RowCells => {
  const cell = (field: WorkItemSheetField) => {
    const index = indexes[field];
    if (index === undefined) return "";
    return (row[index] ?? "").trim().replace(formulaEscape, "");
  };
  return {
    order: cell("order"),
    priority: cell("priority"),
    status: cell("status"),
    kind: cell("kind"),
    where: cell("where"),
    change: cell("change"),
    doneWhen: cell("doneWhen"),
  };
};

// Long cells are cut so a message stays one line.
const quoted = (text: string) =>
  text.length > 40 ? `'${text.slice(0, 39)}…'` : `'${text}'`;

const labelList = (options: readonly ProjectOption<string>[]) =>
  options.map(({ label }) => label).join(", ");

const schemaProblem = (issue: z.core.$ZodIssue) => {
  const [field] = issue.path;
  const header = isWorkItemSheetField(field)
    ? workItemSheetHeader(field)
    : "This row";
  if (issue.code === "too_small") return `${header} is blank.`;
  if (issue.code === "too_big") {
    return `${header} is too long. ${issue.message}`;
  }
  return `${header}: ${issue.message}`;
};

type RowResult = { item: WorkItemImportRow } | { problems: string[] };

const transformRow = (cells: RowCells): RowResult => {
  const problems: string[] = [];

  const choose = <Id extends string>({
    field,
    options,
    fromText,
    fallback,
  }: ChoiceColumn<Id>): Id => {
    const text = cells[field];
    if (text === "") return fallback;
    const id = fromText(text);
    if (id !== undefined) return id;
    problems.push(
      `${workItemSheetHeader(field)} ${quoted(text)} isn't one of ${labelList(options)}.`,
    );
    return fallback;
  };

  // "01" is the same order as 1; a blank order means the row's position.
  const orderOf = (text: string) => {
    if (text === "") return undefined;
    const order = Number(text);
    if (/^\d+$/.test(text) && Number.isSafeInteger(order) && order >= 1) {
      return order;
    }
    problems.push(`Order ${quoted(text)} isn't a whole number from 1.`);
    return undefined;
  };

  const candidate = {
    order: orderOf(cells.order),
    priority: choose(priorityColumn),
    status: choose(statusColumn),
    kind: choose(kindColumn),
    where: cells.where,
    change: cells.change,
    doneWhen: cells.doneWhen,
  };
  const parsed = workItemImportRowSchema.safeParse(candidate);
  if (problems.length === 0 && parsed.success) return { item: parsed.data };

  const schemaProblems = parsed.success
    ? []
    : parsed.error.issues.map(schemaProblem);
  return { problems: [...problems, ...schemaProblems] };
};

// Trailing blank rows are just the end of the sheet, not skipped items.
const withoutTrailingBlankRows = (rows: SheetRows) => {
  let end = rows.length;
  while (end > 0 && isBlankRow(rows[end - 1] ?? [])) end -= 1;
  return rows.slice(0, end);
};

/**
 * Turns the rows under the header into import rows, with a message for each
 * problem a row has. Rows with problems are left out of `rows`.
 */
export const transformRows = (
  rows: SheetRows,
  headerIndex: number,
): TransformedRows => {
  const indexes = mapHeaders(rows[headerIndex] ?? []);
  const result: TransformedRows = { rows: [], errors: [], skipped: 0 };
  const dataRows = withoutTrailingBlankRows(rows).slice(headerIndex + 1);

  dataRows.forEach((row, offset) => {
    if (isBlankRow(row)) {
      result.skipped += 1;
      return;
    }
    const rowNumber = headerIndex + offset + 2;
    const outcome = transformRow(cellsOf(row, indexes));
    if ("item" in outcome) {
      result.rows.push(outcome.item);
      return;
    }
    result.errors.push(
      ...outcome.problems.map((problem) => ({
        row: rowNumber,
        message: `Row ${rowNumber}: ${problem}`,
      })),
    );
  });
  return result;
};
