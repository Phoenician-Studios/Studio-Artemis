"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/current-user";
import { portalRequestsHref } from "@/lib/routes";
import { getWorkItemService } from "@/lib/services/work-item-service";
import type { ActionResult } from "@/lib/types/action-result";
import { workItemInputSchema } from "@/lib/validation/work-item";
import {
  importPreviewedRows,
  previewUploadedSheet,
} from "@/lib/services/work-item-sheet-service";
import type {
  WorkItemImportPreviewResult,
  WorkItemImportResult,
} from "@/lib/work-items/import/import-results";

// Where the client lands after signing in again: the list these act on.
const changesHref = portalRequestsHref("changes");

const invalidItemMessage = "Check the form and try again.";
const addFailedMessage = "We couldn't add the item. Please try again.";

export const addWorkItem = async (input: unknown): Promise<ActionResult> => {
  const user = await requireUser(changesHref);
  const parsed = workItemInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? invalidItemMessage,
    };
  }

  try {
    await getWorkItemService().addClientWorkItem(user.uid, parsed.data);
  } catch (error) {
    console.error("Adding a work item failed", error);
    return { status: "error", message: addFailedMessage };
  }
  refresh();
  return { status: "success" };
};

// Reads an uploaded sheet for the preview; nothing is stored yet.
export const previewWorkItemImport = async (
  formData: FormData,
): Promise<WorkItemImportPreviewResult> => {
  await requireUser(changesHref);
  return previewUploadedSheet(formData);
};

// Clients don't set status, so every imported item starts as to do.
export const importWorkItems = async (
  rows: unknown,
): Promise<WorkItemImportResult> => {
  const user = await requireUser(changesHref);
  const result = await importPreviewedRows(rows, {
    createdBy: user.uid,
    clientUid: user.uid,
    byAdmin: false,
  });
  if (result.status === "success") refresh();
  return result;
};
