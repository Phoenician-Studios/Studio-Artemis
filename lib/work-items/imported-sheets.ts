import type { WorkItem } from "@/lib/types/models";

// The items one uploaded file added, in list order.
export type ImportedSheet = {
  importId: string;
  // When the file was imported: every item from it shares the moment.
  importedAt: Date;
  itemIds: readonly string[];
};

type SheetItem = Pick<WorkItem, "id" | "importId" | "createdAt">;

/** The uploaded sheets the items came from, newest first. */
export const importedSheetsOf = (
  items: readonly SheetItem[],
): ImportedSheet[] => {
  const sheets = new Map<string, { importedAt: Date; itemIds: string[] }>();
  for (const { id, importId, createdAt } of items) {
    if (!importId) continue;
    const sheet = sheets.get(importId) ?? {
      importedAt: createdAt,
      itemIds: [],
    };
    sheet.itemIds.push(id);
    sheets.set(importId, sheet);
  }
  return [...sheets]
    .map(([importId, sheet]) => ({ importId, ...sheet }))
    .sort((a, b) => b.importedAt.getTime() - a.importedAt.getTime());
};
