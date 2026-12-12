import type { ActionResult } from "@/lib/types/action-result";
import type { ParsedWorkItemSheet } from "@/lib/work-items/import/parse-work-item-sheet";

// What the import dialog's two server actions return.

export type WorkItemImportPreviewResult = ActionResult<ParsedWorkItemSheet>;

export type WorkItemImportResult = ActionResult<{ imported: number }>;
