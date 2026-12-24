"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { isSigningOpen } from "@/lib/agreements/is-signing-open";
import { requireUser } from "@/lib/auth/current-user";
import { portalRequestHref, routes } from "@/lib/routes";
import {
  AgreementAlreadySignedError,
  AgreementChangedError,
  AgreementNotFoundError,
  AgreementNotReadyError,
} from "@/lib/services/agreement-errors";
import { getAgreementService } from "@/lib/services/agreement-service";
import { getNotificationService } from "@/lib/services/notification-service";
import type { ActionResult } from "@/lib/types/action-result";
import { requestIdSchema } from "@/lib/validation/admin";
import { signAgreementSchema } from "@/lib/validation/agreement";

const invalidMessage = "Type your full name and tick the box to agree.";
const missingMessage = "This agreement no longer exists.";
const notOpenMessage =
  "Agreements can't be signed online yet. We'll be in touch.";
const notReadyMessage =
  "We're still confirming your final price. You can sign once it's set.";
const changedMessage =
  "This agreement was updated while you were reading it. Refresh the page and read it again before you sign.";
const alreadySignedMessage =
  "This agreement is already signed. Refresh the page to see it.";
const failedMessage =
  "We couldn't save your signature. Please try again in a moment.";

const failure = (message: string): ActionResult => ({
  status: "error",
  message,
});

const failureFor = (error: unknown): ActionResult => {
  if (error instanceof AgreementNotFoundError) return failure(missingMessage);
  if (error instanceof AgreementNotReadyError) return failure(notReadyMessage);
  if (error instanceof AgreementChangedError) return failure(changedMessage);
  if (error instanceof AgreementAlreadySignedError) {
    return failure(alreadySignedMessage);
  }
  console.error("Signing an agreement failed", error);
  return failure(failedMessage);
};

export const signAgreement = async (
  requestId: unknown,
  input: unknown,
): Promise<ActionResult> => {
  const parsedId = requestIdSchema.safeParse(requestId);
  const user = await requireUser(
    parsedId.success ? portalRequestHref(parsedId.data) : routes.portalRequests,
  );
  if (!parsedId.success || !user.email) return failure(missingMessage);
  const parsed = signAgreementSchema.safeParse(input);
  if (!parsed.success) return failure(invalidMessage);
  if (!(await isSigningOpen())) return failure(notOpenMessage);

  const id = parsedId.data;
  try {
    const signature = await getAgreementService().sign(id, {
      uid: user.uid,
      email: user.email,
      name: parsed.data.name,
      version: parsed.data.version,
    });
    after(() => getNotificationService().agreementSigned({ id }, signature));
  } catch (error) {
    return failureFor(error);
  }
  refresh();
  return { status: "success" };
};
