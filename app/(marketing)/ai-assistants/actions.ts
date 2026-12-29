"use server";

import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/current-user";
import { demoRequestMessages } from "@/lib/content/demo-access";
import { suspectedBotMessage } from "@/lib/content/project-request-messages";
import { getClientIp } from "@/lib/http/client-ip";
import { isBotRequest } from "@/lib/security/is-bot-request";
import { DemoRequestRateLimitError } from "@/lib/services/demo-access-errors";
import { getDemoAccessService } from "@/lib/services/demo-access-service";
import type { ActionResult } from "@/lib/types/action-result";
import { demoAccessRequestSubmissionSchema } from "@/lib/validation/demo-access";

const failure = (message: string): ActionResult => ({
  status: "error",
  message,
});

export const submitDemoAccessRequest = async (
  input: unknown,
): Promise<ActionResult> => {
  const parsed = demoAccessRequestSubmissionSchema.safeParse(input);
  if (!parsed.success) return failure(demoRequestMessages.invalid);
  if (await isBotRequest()) return failure(suspectedBotMessage);

  try {
    const user = await getCurrentUser();
    await getDemoAccessService().requestAccess({
      submission: parsed.data,
      // Guests can ask too; a signed-in requester's account can be unlocked.
      account: user?.email ? { uid: user.uid, email: user.email } : undefined,
      clientKey: getClientIp(await headers()),
    });
    return { status: "success" };
  } catch (error) {
    if (error instanceof DemoRequestRateLimitError) {
      return failure(demoRequestMessages.rateLimited);
    }
    console.error("Demo access request failed", error);
    return failure(demoRequestMessages.failed);
  }
};
