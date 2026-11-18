import { z } from "zod";

// The browser call is public; these are the channels a grant unlocks.
export const demoChannels = ["phone", "chat"] as const;

export const demoAccessRequestStatuses = [
  "pending",
  "granted",
  "declined",
] as const;

export const demoGrantModes = ["account", "link"] as const;

export const defaultDemoGrantOptions = { expiresInDays: 7, minutesBudget: 30 };

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const requiredText = (maxLength: number, error?: string) =>
  z.string().trim().min(1, { error }).max(maxLength);

const optionalText = (maxLength: number) =>
  z.preprocess(
    blankToUndefined,
    z.string().trim().min(1).max(maxLength).optional(),
  );

// Lowercased so a request matches the account Firebase Auth stores.
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }).max(254));

const hasNoDuplicates = (values: readonly string[]) =>
  new Set(values).size === values.length;

const channelsSchema = z
  .array(z.enum(demoChannels))
  .min(1, { error: "Pick at least one demo." })
  .refine(hasNoDuplicates, { error: "Pick each demo once." });

// What a visitor fills in on the request form.
export const demoAccessRequestInputSchema = z.object({
  name: requiredText(120, "Enter your name."),
  email: emailSchema,
  company: optionalText(120),
  channels: channelsSchema,
  note: optionalText(1000),
});

// What the form posts: the input plus a hidden field only bots fill in.
export const demoAccessRequestSubmissionSchema =
  demoAccessRequestInputSchema.extend({
    honeypot: z.string().max(1000).default(""),
  });

// What the receptionist collects on a call. The model fills it in, so it is
// validated like any other untrusted input.
export const requestFullDemoInputSchema = z.strictObject({
  name: requiredText(120).describe("The caller's name."),
  email: emailSchema.describe(
    "The caller's email address, where the team sends access.",
  ),
  company: optionalText(120).describe(
    "The caller's company, if they mentioned it.",
  ),
  channels: channelsSchema.describe(
    "Which demos the caller wants: the phone demo, the text chat demo, or both.",
  ),
  note: optionalText(1000).describe(
    "Anything else the caller wants the team to know, briefly.",
  ),
});

export const demoAccessRequestSchema = demoAccessRequestInputSchema.extend({
  // Set when the requester was signed in, so access can go to that account.
  uid: z.string().min(1).optional(),
  // Set when the request came from a receptionist call.
  callId: z.string().min(1).optional(),
  status: z.enum(demoAccessRequestStatuses),
  createdAt: z.date(),
});

// 32 random bytes, base64url, like a call id.
export const demoTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const phoneCodeSchema = z.string().regex(/^\d{6}$/);

const sha256HexSchema = z.string().regex(/^[a-f0-9]{64}$/);

// An account grant names its user; a link grant holds only the hash of the
// token in the link, so a database read can't hand out working links.
export const demoGrantSchema = z
  .object({
    requestId: z.string().min(1),
    channels: z.array(z.enum(demoChannels)).min(1),
    mode: z.enum(demoGrantModes),
    uid: z.string().min(1).optional(),
    tokenHash: sha256HexSchema.optional(),
    // Callers key it in on the phone demo to prove they hold a grant.
    phoneCode: phoneCodeSchema.optional(),
    expiresAt: z.date(),
    minutesBudget: z.int().min(1),
    minutesUsed: z.number().min(0),
    revokedAt: z.date().optional(),
    createdAt: z.date(),
  })
  .refine(
    ({ mode, uid, tokenHash }) =>
      mode === "account"
        ? uid !== undefined && tokenHash === undefined
        : tokenHash !== undefined && uid === undefined,
    { error: "An account grant needs a uid; a link grant needs a token hash." },
  );

// `phoneCodes/{code}`: the grant a phone code was last handed to.
export const phoneCodeIndexSchema = z.object({ grantId: z.string().min(1) });

// What one chat call has charged to its grant so far, keyed by the call id.
export const demoChatUsageSchema = z.object({
  grantId: z.string().min(1),
  minutes: z.number().min(0),
});

const wholeNumberText = (min: number, max: number, error: string) =>
  z
    .union([z.number(), z.string().trim().regex(/^\d+$/, { error })])
    .transform(Number)
    .pipe(z.int().min(min, { error }).max(max, { error }));

// What the admin sets when unlocking a demo.
export const demoGrantOptionsSchema = z.object({
  expiresInDays: wholeNumberText(1, 90, "Enter a number of days from 1 to 90."),
  minutesBudget: wholeNumberText(1, 600, "Enter minutes from 1 to 600."),
});

export type DemoGrantOptionsInput = z.input<typeof demoGrantOptionsSchema>;
export type DemoGrantOptions = z.output<typeof demoGrantOptionsSchema>;
export type DemoAccessRequestInput = z.input<
  typeof demoAccessRequestSubmissionSchema
>;
