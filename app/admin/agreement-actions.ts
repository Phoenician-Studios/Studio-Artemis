"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/current-user";
import { adminRequestHref, routes } from "@/lib/routes";
import {
  getAccountLinkingService,
  RequestNotLinkableError,
} from "@/lib/services/account-linking-service";
import {
  AgreementAlreadySignedError,
  AgreementChangedError,
  AgreementNotFoundError,
} from "@/lib/services/agreement-errors";
import { getAgreementService } from "@/lib/services/agreement-service";
import { AccountNotFoundError } from "@/lib/services/auth-service";
import type { ActionResult } from "@/lib/types/action-result";
import { accountEmailSchema, requestIdSchema } from "@/lib/validation/admin";
import { agreementPricesSchema } from "@/lib/validation/agreement";

const invalidRequestMessage = "That project isn't valid.";
const invalidInputMessage = "Check the form and try again.";
const missingAgreementMessage = "This project has no agreement to price.";
const signedMessage =
  "The client has already signed, so the price can't change.";
const changedMessage =
  "This agreement changed since you opened it. Refresh the page and try again.";
const priceFailedMessage = "We couldn't save the price. Please try again.";
const notLinkableMessage =
  "This request already belongs to an account, or no longer exists. Refresh to see it.";
const linkFailedMessage = "We couldn't link the request. Please try again.";

const failure = (message: string): ActionResult => ({
  status: "error",
  message,
});

// Actions are callable without their page, so each checks the claim itself.
const parseRequestId = async (requestId: unknown) => {
  const parsed = requestIdSchema.safeParse(requestId);
  await requireAdmin(
    parsed.success ? adminRequestHref(parsed.data) : routes.admin,
  );
  return parsed.data;
};

export const confirmAgreementPrices = async (
  requestId: unknown,
  input: unknown,
): Promise<ActionResult> => {
  const id = await parseRequestId(requestId);
  if (!id) return failure(invalidRequestMessage);
  const parsed = agreementPricesSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? invalidInputMessage);
  }

  try {
    await getAgreementService().confirmPrices(id, parsed.data);
  } catch (error) {
    if (error instanceof AgreementNotFoundError) {
      return failure(missingAgreementMessage);
    }
    if (error instanceof AgreementAlreadySignedError) {
      return failure(signedMessage);
    }
    if (error instanceof AgreementChangedError) return failure(changedMessage);
    console.error("Confirming agreement prices failed", error);
    return failure(priceFailedMessage);
  }
  refresh();
  return { status: "success" };
};

export const linkRequestToAccount = async (
  requestId: unknown,
  input: unknown,
): Promise<ActionResult> => {
  const id = await parseRequestId(requestId);
  if (!id) return failure(invalidRequestMessage);
  const parsed = accountEmailSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? invalidInputMessage);
  }

  try {
    await getAccountLinkingService().linkToAccount(id, parsed.data.email);
  } catch (error) {
    if (error instanceof AccountNotFoundError) {
      return failure(
        `No account uses ${error.email}. Ask the client to sign up first.`,
      );
    }
    if (error instanceof RequestNotLinkableError) {
      return failure(notLinkableMessage);
    }
    console.error("Linking a request failed", error);
    return failure(linkFailedMessage);
  }
  refresh();
  return { status: "success" };
};
