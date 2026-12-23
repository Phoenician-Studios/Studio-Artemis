import { z } from "zod";
import { priceSelectionSchema } from "@/lib/pricing/price-selection";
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

// The ranges the wizard offers today, smallest first.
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

export const servicesStepSchema = z.object({
  services: z
    .array(z.enum(serviceIds))
    .min(1, { error: "Pick at least one service." })
    .refine(hasNoDuplicates, { error: "Pick each service once." }),
});

// Picks carried in a link, so anything unknown or repeated is dropped rather
// than refused.
export const parseRequestedServices = (value: string | null) => {
  const requested = new Set(value?.split(","));
  return serviceIds.filter((id) => requested.has(id));
};

export const budgetTimelineStepSchema = z.object({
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

export const contactStepSchema = z.object({
  name: requiredText(maxProjectRequestNameLength, "Enter your name."),
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: "Enter a valid email address." }).max(254)),
  company: requiredText(120, "Enter your company name."),
  website: websiteSchema,
  problem: requiredText(5000, "Tell us what this should solve."),
});

// What a visitor fills in across the three wizard steps.
export const projectRequestInputSchema = z.object({
  ...servicesStepSchema.shape,
  ...budgetTimelineStepSchema.shape,
  ...contactStepSchema.shape,
});

// What an admin records for a client with an account. Name and email come
// from the account, and the admin sets where it stands in the pipeline and,
// once won, in delivery. The date is when the project started, so past work
// can be back-filled.
export const adminProjectInputSchema = z.object({
  title: projectTitleSchema,
  ...servicesStepSchema.shape,
  ...budgetTimelineStepSchema.shape,
  company: requiredText(120, "Enter the client's company name."),
  website: websiteSchema,
  problem: requiredText(5000, "Describe what the project covers."),
  status: z.enum(projectRequestStatuses, { error: "Pick a status." }),
  deliveryStatus: deliveryStatusSchema.default(defaultDeliveryStatus),
  date: pastOrTodaySchema,
});

// What the wizard posts: the input plus a hidden field only bots fill in.
export const projectRequestSubmissionSchema = projectRequestInputSchema.extend({
  honeypot: z.string().max(1000).default(""),
  // From the price calculator. The server works the price out again.
  priceSelection: priceSelectionSchema.optional(),
});

// A half-finished wizard saved in the visitor's tab. Text stays loose because
// it holds whatever was typed so far; the step schemas check it on Continue.
// Zod strips unknown keys, so a stored honeypot value never comes back.
export const intakeDraftSchema = z.object({
  stepIndex: z.number().int().nonnegative(),
  values: z.object({
    services: z.array(z.enum(serviceIds)),
    budget: z.enum(budgetIds).optional(),
    timeline: z.enum(timelineIds).optional(),
    name: z.string(),
    email: z.string(),
    company: z.string(),
    website: z.string(),
    problem: z.string(),
    priceSelection: priceSelectionSchema.optional(),
  }),
});

export const projectRequestSchema = projectRequestInputSchema.extend({
  budget: z.enum(budgetIds),
  // Null when a visitor submits the wizard without an account.
  uid: z.string().min(1).nullable(),
  status: z.enum(projectRequestStatuses),
  // The calculator price the visitor asked for, as text, so it stays as they
  // saw it when prices change.
  estimate: z.string().max(2000).optional(),
  // Both set by an admin; older requests have neither.
  title: z.string().trim().min(1).max(maxProjectTitleLength).optional(),
  deliveryStatus: z.enum(projectDeliveryStatuses).optional(),
  // Set once an admin bills a guest request, so later links reuse it.
  stripeCustomerId: z.string().min(1).optional(),
  createdAt: z.date(),
});
