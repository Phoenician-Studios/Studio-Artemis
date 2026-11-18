"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/current-user";
import { demoInviteMailtoHref } from "@/lib/content/demo-access";
import { routes } from "@/lib/routes";
import {
  DemoAccountNotFoundError,
  DemoGrantNotFoundError,
  DemoRequestNotFoundError,
  DemoRequestNotPendingError,
} from "@/lib/services/demo-access-errors";
import { getDemoAccessService } from "@/lib/services/demo-access-service";
import type { ActionResult } from "@/lib/types/action-result";
import type { DemoGrantOutcome } from "@/lib/types/models";
import { requestIdSchema } from "@/lib/validation/admin";
import { demoGrantOptionsSchema } from "@/lib/validation/demo-access";

const invalidMessage = "That request isn't valid.";
const failedMessage = "We couldn't save that. Please try again.";

const failure = (message: string) => ({ status: "error", message }) as const;

const messageFor = (error: unknown): string => {
  if (error instanceof DemoAccountNotFoundError) {
    return `No account uses ${error.email} yet. Create a link instead, or ask them to sign up first.`;
  }
  if (error instanceof DemoRequestNotFoundError) {
    return "This request no longer exists.";
  }
  if (error instanceof DemoRequestNotPendingError) {
    return "This request was already answered.";
  }
  if (error instanceof DemoGrantNotFoundError) {
    return "This access no longer exists.";
  }
  console.error("Demo access action failed", error);
  return failedMessage;
};

// Actions are callable without their page, so each checks the claim itself,
// then refreshes the page so the list shows the change.
const runAdminAction = async <Data extends object>(
  run: () => Promise<Data>,
): Promise<ActionResult<Data>> => {
  let data: Data;
  try {
    data = await run();
  } catch (error) {
    return failure(messageFor(error));
  }
  refresh();
  return { status: "success", ...data };
};

const parseGrant = (requestId: unknown, form: unknown) => {
  const parsedId = requestIdSchema.safeParse(requestId);
  if (!parsedId.success) return failure(invalidMessage);
  const parsedForm = demoGrantOptionsSchema.safeParse(form);
  if (!parsedForm.success) {
    return failure(parsedForm.error.issues[0]?.message ?? invalidMessage);
  }
  return { requestId: parsedId.data, options: parsedForm.data };
};

export const unlockDemoOnAccount = async (
  requestId: unknown,
  form: unknown,
): Promise<ActionResult<DemoGrantOutcome>> => {
  await requireAdmin(routes.adminDemoAccess);
  const grant = parseGrant(requestId, form);
  if ("status" in grant) return grant;

  return runAdminAction(async () => {
    const { request } = await getDemoAccessService().grantToAccount(grant);
    return { kind: "account" as const, email: request.email };
  });
};

export const createDemoLink = async (
  requestId: unknown,
  form: unknown,
): Promise<ActionResult<DemoGrantOutcome>> => {
  await requireAdmin(routes.adminDemoAccess);
  const grant = parseGrant(requestId, form);
  if ("status" in grant) return grant;

  return runAdminAction(async () => {
    const created = await getDemoAccessService().grantByLink(grant);
    return {
      kind: "link" as const,
      url: created.url,
      mailtoHref: demoInviteMailtoHref({
        name: created.request.name,
        email: created.request.email,
        url: created.url,
        expiresAt: created.grant.expiresAt,
      }),
    };
  });
};

export const declineDemoRequest = async (
  requestId: unknown,
): Promise<ActionResult> => {
  await requireAdmin(routes.adminDemoAccess);
  const parsedId = requestIdSchema.safeParse(requestId);
  if (!parsedId.success) return failure(invalidMessage);

  return runAdminAction(async () => {
    await getDemoAccessService().decline(parsedId.data);
    return {};
  });
};

export const revokeDemoGrant = async (
  grantId: unknown,
): Promise<ActionResult> => {
  await requireAdmin(routes.adminDemoAccess);
  const parsedId = requestIdSchema.safeParse(grantId);
  if (!parsedId.success) return failure(invalidMessage);

  return runAdminAction(async () => {
    await getDemoAccessService().revoke(parsedId.data);
    return {};
  });
};
