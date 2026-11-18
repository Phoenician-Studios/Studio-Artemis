import { z } from "zod";
import { maxUtteranceLength } from "@/lib/validation/receptionist";

// Twilio call SIDs: "CA" and 32 hex characters.
export const twilioCallSidSchema = z.string().regex(/^CA[0-9a-f]{32}$/);

// The voice webhook's steps, carried in its query string: the number's own
// webhook (answer), then the Gather actions for the code and each utterance.
export const phoneVoiceSteps = ["answer", "code", "speech"] as const;

export const phoneVoiceStepSchema = z.enum(phoneVoiceSteps).catch("answer");

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

// Only the fields the demo uses; Twilio sends many more, all signed.
export const twilioVoiceParamsSchema = z.object({
  CallSid: twilioCallSidSchema,
  // Used only as an in-memory rate limit key, never stored or logged.
  From: z.string().max(64).optional(),
  Digits: z.preprocess(blankToUndefined, z.string().max(32).optional()),
  // Speech recognition can run long; the receptionist takes the start of it.
  SpeechResult: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .transform((text) => text.slice(0, maxUtteranceLength))
      .optional(),
  ),
});

export const twilioStatusParamsSchema = z.object({
  CallSid: twilioCallSidSchema,
  CallStatus: z.string().max(32),
});

// Statuses after which Twilio sends nothing more for the call.
export const finalTwilioCallStatuses = [
  "completed",
  "busy",
  "no-answer",
  "failed",
  "canceled",
] as const;

// `demoPhoneCalls/{CallSid}`: what the server knows about one phone call.
// The caller's number is never stored.
export const demoPhoneCallSchema = z.object({
  // Set once the caller keys in a working code.
  grantId: z.string().min(1).optional(),
  callId: z.string().min(1).optional(),
  codeAttempts: z.int().min(0),
  // Speech gathers in a row that heard nothing.
  silences: z.int().min(0),
  createdAt: z.date(),
  // Set by the status callback before it ends the call, so a call still
  // being started learns the caller has gone.
  hungUpAt: z.date().optional(),
  // Set once the status callback has summarized and charged the call.
  finalizedAt: z.date().optional(),
});
