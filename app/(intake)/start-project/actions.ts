"use server";

import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/current-user";
import { submissionFailedMessage } from "@/lib/content/project-request-messages";
import { getClientIp } from "@/lib/http/client-ip";
import {
  getProjectRequestService,
  RateLimitExceededError,
} from "@/lib/services/project-request-service";
import type { ActionResult } from "@/lib/types/action-result";
import { projectRequestSubmissionSchema } from "@/lib/validation/project-request";

const invalidInputMessage =
  "Some answers look incomplete. Check the form and try again.";
const rateLimitedMessage =
  "You've sent several requests in a short time. Please wait a few minutes and try again.";

const failure = (message: string): ActionResult => ({
  status: "error",
  message,
});

export const submitProjectRequest = async (
  input: unknown,
): Promise<ActionResult> => {
  const parsed = projectRequestSubmissionSchema.safeParse(input);
  if (!parsed.success) return failure(invalidInputMessage);

  try {
    const user = await getCurrentUser();
    await getProjectRequestService().submit({
      submission: parsed.data,
      // Guests submit without an account.
      uid: user?.uid ?? null,
      clientKey: getClientIp(await headers()),
    });
    return { status: "success" };
  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      return failure(rateLimitedMessage);
    }
    console.error("Project request submission failed", error);
    return failure(submissionFailedMessage);
  }
};
