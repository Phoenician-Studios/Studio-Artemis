"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { requireAdmin } from "@/lib/auth/current-user";
import { projectDeletionBlockedReason } from "@/lib/content/deletion-blocked";
import { adminClientHref, adminRequestHref, routes } from "@/lib/routes";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { getAdminProjectService } from "@/lib/services/admin-project-service";
import {
  OpenCheckoutsNotExpiredError,
  ProjectCheckoutCompletedError,
  ProjectHasBillingError,
  ProjectNotWonError,
  ProjectRequestNotFoundError,
} from "@/lib/services/project-request-errors";
import type { ActionResult } from "@/lib/types/action-result";
import {
  clientIdSchema,
  deliveryStatusSchema,
  requestIdSchema,
} from "@/lib/validation/admin";
import { adminProjectInputSchema } from "@/lib/validation/project-request";

const invalidClientMessage = "That client isn't valid.";
const invalidProjectMessage = "That project isn't valid.";
const missingClientMessage = "This client's account no longer exists.";
const missingProjectMessage =
  "This project no longer exists. Refresh to see the list.";
const addFailedMessage = "We couldn't add the project. Please try again.";
const saveFailedMessage = "We couldn't save the project. Please try again.";
const invalidDeliveryStatusMessage = "That status isn't valid.";
const deliveryStatusFailedMessage =
  "We couldn't save the delivery status. Please try again.";
const notWonMessage =
  "Mark the project as won before setting its delivery status.";
const deleteFailedMessage = "We couldn't delete the project. Please try again.";
const completedCheckoutMessage =
  "A Stripe Checkout for this project was paid and is still being recorded, so it can't be deleted.";
const openCheckoutsMessage =
  "We couldn't close this project's open Stripe Checkout links, so it wasn't deleted. Please try again.";

const failure = (message: string) => ({ status: "error", message }) as const;

const failureFor = (error: unknown, fallbackMessage: string) => {
  if (error instanceof ClientNotFoundError) {
    return failure(missingClientMessage);
  }
  if (error instanceof ProjectRequestNotFoundError) {
    return failure(missingProjectMessage);
  }
  if (error instanceof ProjectNotWonError) return failure(notWonMessage);
  if (error instanceof ProjectHasBillingError) {
    return failure(projectDeletionBlockedReason);
  }
  if (error instanceof ProjectCheckoutCompletedError) {
    return failure(completedCheckoutMessage);
  }
  // Logged too: Stripe failing to answer is worth a look, not just a retry.
  if (error instanceof OpenCheckoutsNotExpiredError) {
    console.error("Project delete kept open Checkouts", error);
    return failure(openCheckoutsMessage);
  }
  console.error("Project action failed", error);
  return failure(fallbackMessage);
};

const firstIssueOf = (error: z.ZodError) =>
  error.issues[0]?.message ?? invalidProjectMessage;

// Actions are callable without their page, so each checks the claim itself.
// An id that can't be a project returns a signed-out admin to the list.
const requireAdminForProject = async (projectId: unknown) => {
  const parsedId = requestIdSchema.safeParse(projectId);
  await requireAdmin(
    parsedId.success ? adminRequestHref(parsedId.data) : routes.admin,
  );
  return parsedId;
};

// Records a project the studio agreed with a client, on their account. It
// skips the wizard's rate limit and honeypot: only an admin gets this far.
export const addProjectForClient = async (
  clientUid: unknown,
  form: unknown,
): Promise<ActionResult> => {
  const parsedUid = clientIdSchema.safeParse(clientUid);
  // Actions are callable without their page, so each checks the claim itself.
  await requireAdmin(
    parsedUid.success ? adminClientHref(parsedUid.data) : routes.adminClients,
  );
  if (!parsedUid.success) return failure(invalidClientMessage);
  const parsedForm = adminProjectInputSchema.safeParse(form);
  if (!parsedForm.success) return failure(firstIssueOf(parsedForm.error));

  try {
    await getAdminProjectService().addProjectForClient(
      parsedUid.data,
      parsedForm.data,
    );
  } catch (error) {
    return failureFor(error, addFailedMessage);
  }
  refresh();
  return { status: "success" };
};

// The edit form sends the same fields as Add project.
export const updateProject = async (
  projectId: unknown,
  form: unknown,
): Promise<ActionResult> => {
  const parsedId = await requireAdminForProject(projectId);
  if (!parsedId.success) return failure(invalidProjectMessage);
  const parsedForm = adminProjectInputSchema.safeParse(form);
  if (!parsedForm.success) return failure(firstIssueOf(parsedForm.error));

  try {
    await getAdminProjectService().updateProject(
      parsedId.data,
      parsedForm.data,
    );
  } catch (error) {
    return failureFor(error, saveFailedMessage);
  }
  refresh();
  return { status: "success" };
};

// Where a won project's work stands, which the client sees in place of Won.
export const changeDeliveryStatus = async (
  projectId: unknown,
  deliveryStatus: unknown,
): Promise<ActionResult> => {
  const parsedId = await requireAdminForProject(projectId);
  if (!parsedId.success) return failure(invalidProjectMessage);
  const parsedStatus = deliveryStatusSchema.safeParse(deliveryStatus);
  if (!parsedStatus.success) return failure(invalidDeliveryStatusMessage);

  try {
    await getAdminProjectService().changeDeliveryStatus(
      parsedId.data,
      parsedStatus.data,
    );
  } catch (error) {
    return failureFor(error, deliveryStatusFailedMessage);
  }
  refresh();
  return { status: "success" };
};

// The project's page is gone once it's deleted, so the admin lands on the
// requests list. redirect() throws to navigate, so it runs outside the try.
export const deleteProject = async (
  projectId: unknown,
): Promise<ActionResult> => {
  const parsedId = await requireAdminForProject(projectId);
  if (!parsedId.success) return failure(invalidProjectMessage);

  try {
    await getAdminProjectService().deleteProject(parsedId.data);
  } catch (error) {
    return failureFor(error, deleteFailedMessage);
  }
  redirect(routes.admin);
};
