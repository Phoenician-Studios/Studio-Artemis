import { z } from "zod";

export const receptionistChannels = ["browser", "phone", "chat"] as const;

export const receptionistCallStatuses = ["active", "ended"] as const;

export const transcriptRoles = ["caller", "receptionist"] as const;

export const callLeadKinds = ["lead", "booking"] as const;

// Long enough for a rambling caller, short enough to bound a turn's cost.
export const maxUtteranceLength = 1000;

export const maxTranscriptTextLength = 4000;

export const maxSummaryLength = 2000;

// Room for the greeting plus two entries per turn at the per-call cap.
const maxTranscriptEntries = 64;

const requiredText = (maxLength: number) =>
  z.string().trim().min(1).max(maxLength);

const optionalText = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().max(maxLength).optional(),
  );

export const transcriptEntrySchema = z.object({
  role: z.enum(transcriptRoles),
  text: requiredText(maxTranscriptTextLength),
  at: z.date(),
});

// What the receptionist's tools collect. The model fills these in, so they are
// validated like any other untrusted input before they touch a call.
export const captureLeadInputSchema = z.strictObject({
  name: requiredText(120).describe("The caller's name."),
  email: z
    .preprocess(
      (value) =>
        typeof value === "string" && value.trim() === "" ? undefined : value,
      z.string().trim().pipe(z.email().max(254)).optional(),
    )
    .describe("The caller's email address, if they gave one."),
  phone: optionalText(40).describe(
    "The caller's phone number, if they gave one.",
  ),
  need: requiredText(1000).describe(
    "What the caller wants built or help with, in a sentence or two.",
  ),
});

export const bookDiscoveryCallInputSchema = captureLeadInputSchema.extend({
  preferredTime: requiredText(200).describe(
    "When the caller would like the discovery call, in their own words (for example 'Tuesday afternoon').",
  ),
});

export const endCallInputSchema = z.strictObject({
  reason: optionalText(200).describe("Why the call is ending, briefly."),
});

export const callLeadSchema = z.object({
  name: requiredText(120),
  email: z.email().max(254).optional(),
  phone: optionalText(40),
  need: requiredText(1000),
  preferredTime: optionalText(200),
  kind: z.enum(callLeadKinds),
});

export const receptionistCallSchema = z.object({
  channel: z.enum(receptionistChannels),
  // Set from step 2 on, when a gated channel runs under a demo grant.
  grantId: z.string().min(1).optional(),
  transcript: z.array(transcriptEntrySchema).max(maxTranscriptEntries),
  turnCount: z.int().min(0),
  lead: callLeadSchema.optional(),
  summary: requiredText(maxSummaryLength).optional(),
  status: z.enum(receptionistCallStatuses),
  startedAt: z.date(),
  endedAt: z.date().optional(),
});

// 32 random bytes, base64url: the id is the only thing a caller holds, so it
// must not be guessable.
export const callIdSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const callTurnInputSchema = z.object({
  utterance: requiredText(maxUtteranceLength),
});

// A chat request may carry the token from a private demo link. It travels in
// the body, never the URL, so it stays out of logs and Referer headers. It is
// only a lookup key; a malformed one resolves to no grant.
const demoChatCredentialFields = { token: z.string().max(100).optional() };

export const demoChatRequestSchema = z.object(demoChatCredentialFields);

export const demoChatTurnInputSchema = callTurnInputSchema.extend(
  demoChatCredentialFields,
);

// One line per event on the NDJSON stream a turn answers with.
export const turnEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("done"), callEnded: z.boolean() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export const startedCallSchema = z.object({
  callId: callIdSchema,
  greeting: z.string().min(1),
});

export const endedCallSchema = z.object({
  summary: z.string().min(1),
  lead: callLeadSchema.nullable(),
});
