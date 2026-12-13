"use server";

import { refresh } from "next/cache";
import type { z } from "zod";
import { requireAdmin } from "@/lib/auth/current-user";
import { workItemDeletionBlockedReasons } from "@/lib/content/deletion-blocked";
import { adminWorkItemsHref } from "@/lib/routes";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import {
  WorkItemBilledError,
  WorkItemNotFoundError,
} from "@/lib/services/work-item-errors";
import { getWorkItemService } from "@/lib/services/work-item-service";
import type { ActionResult } from "@/lib/types/action-result";
import type { WorkItemUpdate } from "@/lib/types/models";
import { clientIdSchema, workItemIdSchema } from "@/lib/validation/admin";
import {
  adminWorkItemInputSchema,
  workItemEditSchema,
  workItemStatusChangeSchema,
} from "@/lib/validation/work-item";
import {
  importPreviewedRows,
  previewUploadedSheet,
} from "@/lib/services/work-item-sheet-service";
import type {
  WorkItemImportPreviewResult,
  WorkItemImportResult,
} from "@/lib/work-items/import/import-results";

// Where a signed-out admin returns to: the admin home's changes tab.
const workItemsPath = adminWorkItemsHref();

const invalidItemMessage = "That work item isn't valid.";
const invalidClientMessage = "That client isn't valid.";
const missingItemMessage =
  "This work item no longer exists. Refresh to see the list.";
const missingClientMessage = "This client's account no longer exists.";
const saveFailedMessage = "We couldn't save the change. Please try again.";
const deleteFailedMessage = "We couldn't delete the item. Please try again.";
const addFailedMessage = "We couldn't add the item. Please try again.";

const failure = (message: string) => ({ status: "error", message }) as const;

const success: ActionResult = { status: "success" };

const firstIssueOf = (error: z.ZodError) =>
  error.issues[0]?.message ?? invalidItemMessage;

const failureFor = (error: unknown, fallbackMessage: string) => {
  if (error instanceof WorkItemNotFoundError) {
    return failure(missingItemMessage);
  }
  if (error instanceof ClientNotFoundError) {
    return failure(missingClientMessage);
  }
  if (error instanceof WorkItemBilledError) {
    return failure(workItemDeletionBlockedReasons[error.billingStatus]);
  }
  console.error("Work item action failed", error);
  return failure(fallbackMessage);
};

const saveChanges = async (
  itemId: unknown,
  changes: unknown,
  schema: z.ZodType<WorkItemUpdate>,
): Promise<ActionResult> => {
  // Actions are callable without their page, so each checks the claim itself.
  await requireAdmin(workItemsPath);
  const parsedId = workItemIdSchema.safeParse(itemId);
  if (!parsedId.success) return failure(invalidItemMessage);
  const parsedChanges = schema.safeParse(changes);
  if (!parsedChanges.success) return failure(firstIssueOf(parsedChanges.error));

  try {
    await getWorkItemService().updateWorkItem(
      parsedId.data,
      parsedChanges.data,
    );
  } catch (error) {
    return failureFor(error, saveFailedMessage);
  }
  refresh();
  return success;
};

export const updateWorkItemStatus = async (itemId: unknown, status: unknown) =>
  saveChanges(itemId, { status }, workItemStatusChangeSchema);

// The edit form sends every field, the order as typed text.
export const updateWorkItem = async (itemId: unknown, form: unknown) =>
  saveChanges(itemId, form, workItemEditSchema);

export const deleteWorkItem = async (
  itemId: unknown,
): Promise<ActionResult> => {
  await requireAdmin(workItemsPath);
  const parsedId = workItemIdSchema.safeParse(itemId);
  if (!parsedId.success) return failure(invalidItemMessage);

  try {
    await getWorkItemService().deleteWorkItem(parsedId.data);
  } catch (error) {
    return failureFor(error, deleteFailedMessage);
  }
  refresh();
  return success;
};

// Goes to the end of the client's list, with the status the admin picked.
export const addWorkItemForClient = async (
  clientUid: unknown,
  form: unknown,
): Promise<ActionResult> => {
  const admin = await requireAdmin(workItemsPath);
  const parsedUid = clientIdSchema.safeParse(clientUid);
  if (!parsedUid.success) return failure(invalidClientMessage);
  const parsedForm = adminWorkItemInputSchema.safeParse(form);
  if (!parsedForm.success) return failure(firstIssueOf(parsedForm.error));

  try {
    await getWorkItemService().addAdminWorkItem(
      admin.uid,
      parsedUid.data,
      parsedForm.data,
    );
  } catch (error) {
    return failureFor(error, addFailedMessage);
  }
  refresh();
  return success;
};

// Reads a sheet uploaded for a client; nothing is stored yet. The client is
// bound by the page, and checked again when the rows are imported.
export const previewClientWorkItemImport = async (
  clientUid: unknown,
  formData: FormData,
): Promise<WorkItemImportPreviewResult> => {
  await requireAdmin(workItemsPath);
  if (!clientIdSchema.safeParse(clientUid).success) {
    return failure(invalidClientMessage);
  }
  return previewUploadedSheet(formData);
};

// Admins set status, so the sheet's statuses are kept.
export const importClientWorkItems = async (
  clientUid: unknown,
  rows: unknown,
): Promise<WorkItemImportResult> => {
  const admin = await requireAdmin(workItemsPath);
  const parsedUid = clientIdSchema.safeParse(clientUid);
  if (!parsedUid.success) return failure(invalidClientMessage);

  const result = await importPreviewedRows(rows, {
    createdBy: admin.uid,
    clientUid: parsedUid.data,
    byAdmin: true,
  });
  if (result.status === "success") refresh();
  return result;
};
