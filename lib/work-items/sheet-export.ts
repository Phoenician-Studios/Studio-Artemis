import {
  workItemKindLabel,
  workItemPriorityLabel,
  workItemStatusLabel,
} from "@/lib/content/work-item-labels";
import type { WorkItem } from "@/lib/types/models";
import {
  workItemSheetColumns,
  type WorkItemSheetField,
} from "@/lib/work-items/sheet-columns";

type WorkItemSheetCells = Record<WorkItemSheetField, string>;

// Labels rather than ids, so the sheet reads like the one the client sent.
const cellsOf = (item: WorkItem): WorkItemSheetCells => ({
  order: String(item.order),
  priority: workItemPriorityLabel(item.priority),
  status: workItemStatusLabel(item.status),
  kind: workItemKindLabel(item.kind),
  where: item.where,
  change: item.change,
  doneWhen: item.doneWhen ?? "",
});

/** One exported sheet row, in the column order of workItemSheetColumns. */
export const workItemSheetRow = (item: WorkItem): string[] => {
  const cells = cellsOf(item);
  return workItemSheetColumns.map(({ field }) => cells[field]);
};

// Accents fold to plain letters, and every other run of non-letters becomes
// one hyphen, so the name is safe in any file system and download header.
const fileNameSlug = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** work-items-YYYY-MM-DD.csv, with the client's name for admin downloads. */
export const workItemSheetFilename = (date: Date, clientName?: string) => {
  const slug = clientName ? fileNameSlug(clientName) : "";
  const parts = ["work-items", slug, isoDay(date)].filter(Boolean);
  return `${parts.join("-")}.csv`;
};
