import { NextResponse } from "next/server";
import { AnthropicNotConfiguredError } from "@/lib/anthropic/errors";
import { isModelError } from "@/lib/anthropic/conversation-model";
import {
  DemoChatAccessError,
  DemoMinutesSpentError,
} from "@/lib/services/demo-access-errors";
import {
  CallBusyError,
  CallLimitReachedError,
  CallNotActiveError,
  CallNotFoundError,
  CallRateLimitError,
} from "@/lib/services/receptionist-errors";

export const jsonError = (status: number, message: string) =>
  NextResponse.json({ error: message }, { status });

const statusFor = (error: Error): number | undefined => {
  if (error instanceof CallRateLimitError) return 429;
  if (error instanceof CallNotFoundError) return 404;
  if (error instanceof DemoChatAccessError) return 403;
  if (
    error instanceof DemoMinutesSpentError ||
    error instanceof CallNotActiveError ||
    error instanceof CallLimitReachedError ||
    error instanceof CallBusyError
  ) {
    return 409;
  }
  return undefined;
};

// Maps the receptionist's expected failures to HTTP; anything else is a bug
// and is rethrown so it surfaces as a 500.
export const receptionistErrorResponse = (error: unknown): NextResponse => {
  if (!(error instanceof Error)) throw error;
  // The key's name stays on the server; visitors only learn it isn't live.
  if (error instanceof AnthropicNotConfiguredError) {
    return jsonError(503, "The AI receptionist demo isn't available yet.");
  }

  const status = statusFor(error);
  if (status) return jsonError(status, error.message);
  if (isModelError(error)) {
    console.error("The receptionist model request failed.", error);
    return jsonError(
      502,
      "The receptionist couldn't answer. Please try again.",
    );
  }
  throw error;
};
