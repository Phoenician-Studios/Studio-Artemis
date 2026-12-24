"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import {
  AccountNotFoundError,
  AlreadyAdminError,
  getAuthService,
} from "@/lib/services/auth-service";
import type { ActionResult } from "@/lib/types/action-result";
import { accountEmailSchema } from "@/lib/validation/admin";

const invalidMessage = "Enter a valid email address.";
const failedMessage = "We couldn't save that. Please try again.";

const messageFor = (error: unknown): string => {
  if (error instanceof AccountNotFoundError) {
    return `No account uses ${error.email} yet. Ask them to sign up first.`;
  }
  if (error instanceof AlreadyAdminError) {
    return `${error.email} is already an admin.`;
  }
  console.error("Granting admin failed", error);
  return failedMessage;
};

// Callable without its page, so it checks the claim itself.
export const grantAdminAccess = async (
  form: unknown,
): Promise<ActionResult<{ email: string }>> => {
  await requireAdmin(routes.adminSettings);
  const parsed = accountEmailSchema.safeParse(form);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? invalidMessage,
    };
  }

  const { email } = parsed.data;
  try {
    await getAuthService().grantAdmin(email);
  } catch (error) {
    return { status: "error", message: messageFor(error) };
  }
  refresh();
  return { status: "success", email };
};
