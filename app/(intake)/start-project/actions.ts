"use server";

import { headers } from "next/headers";
import { getClientIp } from "@/lib/http/client-ip";
import {
  getProjectRequestService,
  RateLimitExceededError,
} from "@/lib/services/project-request-service";
import { siteConfig } from "@/lib/site-config";
import type { ActionResult } from "@/lib/types/action-result";
import { projectRequestSubmissionSchema } from "@/lib/validation/project-request";

const invalidInputMessage =
  "Some answers look incomplete. Check the form and try again.";
const rateLimitedMessage =
  "You've sent several requests in a short time. Please wait a few minutes and try again.";
const unexpectedFailureMessage = `We couldn't send your request. Please try again or email ${siteConfig.email}.`;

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
    await getProjectRequestService().submit({
      submission: parsed.data,
      // Auth (#5) attaches the signed-in client's uid here.
      uid: null,
      clientKey: getClientIp(await headers()),
    });
    return { status: "success" };
  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      return failure(rateLimitedMessage);
    }
    console.error("Project request submission failed", error);
    return failure(unexpectedFailureMessage);
  }
};
