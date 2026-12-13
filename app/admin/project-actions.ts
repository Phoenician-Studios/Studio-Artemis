"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/current-user";
import { adminClientHref, routes } from "@/lib/routes";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { getAdminProjectService } from "@/lib/services/admin-project-service";
import type { ActionResult } from "@/lib/types/action-result";
import { clientIdSchema } from "@/lib/validation/admin";
import { adminProjectInputSchema } from "@/lib/validation/project-request";

const invalidClientMessage = "That client isn't valid.";
const invalidProjectMessage = "That project isn't valid.";
const missingClientMessage = "This client's account no longer exists.";
const addFailedMessage = "We couldn't add the project. Please try again.";

const failure = (message: string) => ({ status: "error", message }) as const;

// Records a project the studio agreed with a client, on their account. It
// skips the wizard's rate limit and honeypot: only an admin gets this far.
export const addProjectForClient = async (
  clientUid: unknown,
  form: unknown,
): Promise<ActionResult> => {
  const parsedUid = clientIdSchema.safeParse(clientUid);
  // Actions are callable without their page, so each checks the claim itself.
  // An id that can't be a client returns a signed-out admin to the list.
  await requireAdmin(
    parsedUid.success ? adminClientHref(parsedUid.data) : routes.adminClients,
  );
  if (!parsedUid.success) return failure(invalidClientMessage);
  const parsedForm = adminProjectInputSchema.safeParse(form);
  if (!parsedForm.success) {
    return failure(
      parsedForm.error.issues[0]?.message ?? invalidProjectMessage,
    );
  }

  try {
    await getAdminProjectService().addProjectForClient(
      parsedUid.data,
      parsedForm.data,
    );
  } catch (error) {
    if (error instanceof ClientNotFoundError) {
      return failure(missingClientMessage);
    }
    console.error("Adding a project failed", error);
    return failure(addFailedMessage);
  }
  refresh();
  return { status: "success" };
};
