"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import type { SendContactRequest } from "@/components/contact/contact-form";
import { isSigningOpen } from "@/lib/agreements/is-signing-open";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  submissionFailedMessage,
  suspectedBotMessage,
} from "@/lib/content/project-request-messages";
import { getClientIp } from "@/lib/http/client-ip";
import { getNotificationService } from "@/lib/services/notification-service";
import { isBotRequest } from "@/lib/security/is-bot-request";
import {
  getProjectRequestService,
  RateLimitExceededError,
} from "@/lib/services/project-request-service";
import { contactRequestSchema } from "@/lib/validation/project-request";

const invalidInputMessage =
  "Some answers look incomplete. Check the form and try again.";
const rateLimitedMessage =
  "You've sent several messages in a short time. Please wait a few minutes and try again.";

const failure = (message: string) => ({ status: "error", message }) as const;

export const sendContactRequest = async (
  input: unknown,
): ReturnType<SendContactRequest> => {
  const parsed = contactRequestSchema.safeParse(input);
  if (!parsed.success) return failure(invalidInputMessage);
  if (await isBotRequest()) return failure(suspectedBotMessage);

  try {
    const user = await getCurrentUser();
    const request = await getProjectRequestService().submit({
      contact: parsed.data,
      // Guests submit without an account.
      uid: user?.uid ?? null,
      clientKey: getClientIp(await headers()),
    });
    if (request) after(() => getNotificationService().requestReceived(request));
    return {
      status: "success",
      isSignedIn: user !== undefined,
      canSign:
        request?.agreement?.needsFinalPrice === false &&
        (await isSigningOpen()),
    };
  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      return failure(rateLimitedMessage);
    }
    console.error("Contact request failed", error);
    return failure(submissionFailedMessage);
  }
};
