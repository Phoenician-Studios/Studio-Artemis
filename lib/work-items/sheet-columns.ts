import type { WorkItemImportRow } from "@/lib/types/models";

export type WorkItemSheetField = keyof WorkItemImportRow;

type ColumnNames = {
  // What the template and export write in the header row.
  header: string;
  // Other headers clients use for the same column.
  aliases: readonly string[];
};

export type WorkItemSheetColumn = ColumnNames & { field: WorkItemSheetField };

const columnNames = {
  order: { header: "Order", aliases: ["#", "No", "Number"] },
  priority: { header: "Priority", aliases: [] },
  status: { header: "Status", aliases: [] },
  kind: { header: "Type", aliases: ["Kind", "Category"] },
  where: { header: "Where", aliases: ["Area", "Page", "Location"] },
  change: {
    header: "Exact change",
    aliases: ["Change", "Description", "Request", "Details"],
  },
  doneWhen: {
    header: "Done when / dependency",
    aliases: ["Done when", "Dependency", "Acceptance", "Acceptance criteria"],
  },
} as const satisfies Record<WorkItemSheetField, ColumnNames>;

// The order the template and export write. Imports find columns by header,
// so a client's sheet can have them in any order.
const columnOrder = [
  "order",
  "priority",
  "status",
  "kind",
  "where",
  "change",
  "doneWhen",
] as const satisfies readonly WorkItemSheetField[];

export const workItemSheetColumns: readonly WorkItemSheetColumn[] =
  columnOrder.map((field) => ({ field, ...columnNames[field] }));

export const workItemSheetHeaders = workItemSheetColumns.map(
  ({ header }) => header,
);

export const workItemSheetHeader = (field: WorkItemSheetField) =>
  columnNames[field].header;

export const isWorkItemSheetField = (
  value: unknown,
): value is WorkItemSheetField =>
  typeof value === "string" && Object.hasOwn(columnNames, value);
