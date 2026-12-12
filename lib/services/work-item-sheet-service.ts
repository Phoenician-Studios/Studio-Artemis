import "server-only";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { getWorkItemService } from "@/lib/services/work-item-service";
import {
  workItemImportRowsSchema,
  workItemSheetUploadSchema,
} from "@/lib/validation/work-item";
import type {
  WorkItemImportPreviewResult,
  WorkItemImportResult,
} from "@/lib/work-items/import/import-results";
import {
  parseWorkItemSheet,
  type ParsedWorkItemSheet,
} from "@/lib/work-items/import/parse-work-item-sheet";
import {
  checkWorkItemSheetFile,
  WorkItemSheetError,
  workItemSheetMessages,
} from "@/lib/work-items/import/sheet-file";

/**
 * Reads an uploaded sheet for the import preview. Stores nothing; throws a
 * WorkItemSheetError when the file as a whole can't be imported.
 */
export const previewWorkItemSheet = async (
  file: File,
): Promise<ParsedWorkItemSheet> => {
  // Name and size first, so an oversized upload is never read into memory.
  checkWorkItemSheetFile(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return parseWorkItemSheet(bytes, file.name);
};

// The two steps behind the import dialog, shared by the portal and admin
// actions. Each action checks who is signed in first and refreshes after.

const staleRowsMessage =
  "Those rows aren't valid any more. Preview the file again.";
const importFailedMessage = "We couldn't import the items. Please try again.";
const missingClientMessage = "This client's account no longer exists.";

const failure = (message: string) => ({ status: "error", message }) as const;

export const previewUploadedSheet = async (
  formData: FormData,
): Promise<WorkItemImportPreviewResult> => {
  const upload = workItemSheetUploadSchema.safeParse({
    file: formData.get("file"),
  });
  if (!upload.success) return failure(workItemSheetMessages.wrongType);

  try {
    const preview = await previewWorkItemSheet(upload.data.file);
    return { status: "success", ...preview };
  } catch (error) {
    if (error instanceof WorkItemSheetError) return failure(error.message);
    console.error("Previewing a work item sheet failed", error);
    return failure(workItemSheetMessages.unreadable);
  }
};

type ImportOwner = {
  createdBy: string;
  clientUid: string;
  byAdmin: boolean;
};

// The rows come back from the browser, so they are checked again here.
export const importPreviewedRows = async (
  rows: unknown,
  owner: ImportOwner,
): Promise<WorkItemImportResult> => {
  const parsed = workItemImportRowsSchema.safeParse(rows);
  if (!parsed.success) return failure(staleRowsMessage);

  try {
    const imported = await getWorkItemService().importWorkItems({
      ...owner,
      rows: parsed.data,
    });
    return { status: "success", imported: imported.length };
  } catch (error) {
    if (error instanceof ClientNotFoundError) {
      return failure(missingClientMessage);
    }
    console.error("Importing work items failed", error);
    return failure(importFailedMessage);
  }
};
