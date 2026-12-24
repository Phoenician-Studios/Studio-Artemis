import { z } from "zod";
import { priceSelectionSchema } from "@/lib/pricing/price-selection";
import { agreementSchema } from "@/lib/validation/agreement";
import { campaignSchema } from "@/lib/validation/campaign";
import { pastOrTodaySchema } from "@/lib/validation/past-day";

export const projectRequestStatuses = [
  "new",
  "contacted",
  "quoted",
  "won",
  "lost",
] as const;

// Where a won project's work stands; labels live in lib/content/project-delivery.ts.
export const projectDeliveryStatuses = [
  "not_started",
  "in_progress",
  "in_review",
  "on_hold",
  "completed",
] as const;

// Won projects saved before delivery statuses existed read as under way.
export const defaultDeliveryStatus = "in_progress";

// Stored as stable ids; display labels live in lib/content/project-request-options.ts.
export const serviceIds = [
  "website",
  "google-business",
  "google-ads",
  "analytics",
  "admin-dashboard",
  "ai-assistant",
  "logo",
  "web-app",
  "mobile-app",
] as const;

// The ranges an admin can pick today, smallest first.
export const offeredBudgetIds = [
  "under-1k",
  "1k-2500",
  "2500-5k",
  "5k-10k",
  "10k-25k",
  "25k-plus",
  "not-sure",
] as const;

// Requests saved before the small-project ranges existed still hold these.
const retiredBudgetIds = ["under-5k"] as const;

export const budgetIds = [...offeredBudgetIds, ...retiredBudgetIds] as const;

export const timelineIds = [
  "asap",
  "1-3-months",
  "3-6-months",
  "flexible",
] as const;

// How a visitor says they heard about the studio, in the order the form lists
// them. Labels live in lib/content/lead-sources.ts.
export const referralSources = [
  "google",
  "word-of-mouth",
  "outreach",
  "print",
  "social",
  "other",
] as const;

const requiredText = (maxLength: number, error: string) =>
  z.string().trim().min(1, { error }).max(maxLength);

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

// People type "acme.com", not "https://acme.com".
const withHttpsScheme = (value: unknown) => {
  const candidate = blankToUndefined(value);
  if (typeof candidate !== "string") return candidate;

  const website = candidate.trim();
  return /^[a-z][a-z\d+.-]*:/i.test(website) ? website : `https://${website}`;
};

const websiteSchema = z.preprocess(
  withHttpsScheme,
  z
    .url({
      protocol: /^https?$/,
      hostname: z.regexes.domain,
      error: "Enter a valid website address, like acme.com.",
    })
    .max(2048)
    .optional(),
);

const hasNoDuplicates = (values: readonly string[]) =>
  new Set(values).size === values.length;

export const projectServicesSchema = z.object({
  services: z
    .array(z.enum(serviceIds))
    .min(1, { error: "Pick at least one service." })
    .refine(hasNoDuplicates, { error: "Pick each service once." }),
});

export const projectScopeSchema = z.object({
  budget: z.enum(offeredBudgetIds, { error: "Pick a budget range." }),
  timeline: z.enum(timelineIds, { error: "Pick a launch window." }),
});

export const maxProjectRequestNameLength = 120;

export const maxProjectTitleLength = 120;

// The admin's name for the project, like "Google Analytics Setup". Blank
// means none, so the project falls back to its services.
const projectTitleSchema = z.preprocess(
  blankToUndefined,
  z
    .string()
    .trim()
    .max(maxProjectTitleLength, {
      error: `Keep the project name to ${maxProjectTitleLength} characters.`,
    })
    .optional(),
);

export const deliveryStatusSchema = z.enum(projectDeliveryStatuses, {
  error: "Pick a delivery status.",
});

// What an admin records for a client with an account. Name and email come
// from the account, and the admin sets where it stands in the pipeline and,
// once won, in delivery. The date is when the project started, so past work
// can be back-filled.
export const adminProjectInputSchema = z.object({
  title: projectTitleSchema,
  ...projectServicesSchema.shape,
  ...projectScopeSchema.shape,
  company: requiredText(120, "Enter the client's company name."),
  website: websiteSchema,
  problem: requiredText(5000, "Describe what the project covers."),
  status: z.enum(projectRequestStatuses, { error: "Pick a status." }),
  deliveryStatus: deliveryStatusSchema.default(defaultDeliveryStatus),
  date: pastOrTodaySchema,
});

const digitCount = (text: string) => text.replace(/\D/g, "").length;

// Any way of writing a number: spaces, dots, brackets, an extension.
const phoneSchema = z.preprocess(
  blankToUndefined,
  z
    .string()
    .trim()
    .max(40, { error: "Enter a valid phone number." })
    .refine((phone) => digitCount(phone) >= 7, {
      error: "Enter a valid phone number.",
    })
    .optional(),
);

// What a visitor sends from the contact form, plus a hidden field only bots
// fill in.
export const contactRequestSchema = z.object({
  name: requiredText(maxProjectRequestNameLength, "Enter your name."),
  // Lowercase like Firebase Auth keeps it, so a request can be matched to the
  // account its sender creates later.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address." }).max(254)),
  phone: phoneSchema,
  message: requiredText(5000, "Tell us how we can help."),
  honeypot: z.string().max(1000).default(""),
  referralSource: z.preprocess(
    blankToUndefined,
    z.enum(referralSources).optional(),
  ),
  // From the link they arrived by, not typed, so a broken one is dropped
  // instead of refusing the message.
  campaign: campaignSchema.optional().catch(undefined),
  // From the price calculator. The server works the price out again.
  priceSelection: priceSelectionSchema.optional(),
});

// The contact form asks only for a name, an email and a message, so the rest
// is missing until an admin fills it in.
export const projectRequestSchema = z.object({
  name: contactRequestSchema.shape.name,
  email: contactRequestSchema.shape.email,
  phone: contactRequestSchema.shape.phone,
  problem: requiredText(5000, "Describe the request."),
  services: z
    .array(z.enum(serviceIds))
    .refine(hasNoDuplicates, { error: "Pick each service once." }),
  budget: z.enum(budgetIds).optional(),
  timeline: z.enum(timelineIds).optional(),
  company: z.string().trim().min(1).max(120).optional(),
  website: websiteSchema,
  // Null when a visitor writes in without an account.
  uid: z.string().min(1).nullable(),
  status: z.enum(projectRequestStatuses),
  // The calculator price the visitor asked for, as text, so it stays as they
  // saw it when prices change.
  estimate: z.string().max(2000).optional(),
  // Where the visitor came from; requests from before December 2026 and
  // visitors who skipped the question have neither.
  referralSource: z.enum(referralSources).optional(),
  campaign: campaignSchema.optional(),
  // Set when the visitor sent a price: what they sign before paying.
  agreement: agreementSchema.optional(),
  // Both set by an admin; older requests have neither.
  title: z.string().trim().min(1).max(maxProjectTitleLength).optional(),
  deliveryStatus: z.enum(projectDeliveryStatuses).optional(),
  // Set once an admin bills a guest request, so later links reuse it.
  stripeCustomerId: z.string().min(1).optional(),
  createdAt: z.date(),
});
