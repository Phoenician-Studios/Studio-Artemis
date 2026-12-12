"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { getWorkItemService } from "@/lib/services/work-item-service";
import type { ActionResult } from "@/lib/types/action-result";
import { workItemInputSchema } from "@/lib/validation/work-item";

const invalidItemMessage = "Check the form and try again.";
const addFailedMessage = "We couldn't add the item. Please try again.";

export const addWorkItem = async (input: unknown): Promise<ActionResult> => {
  const user = await requireUser(routes.portalWorkItems);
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
