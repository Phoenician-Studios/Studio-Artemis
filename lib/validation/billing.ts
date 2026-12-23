import { z } from "zod";
import { billingCurrency } from "@/lib/stripe/catalog";
import { isDocumentId } from "@/lib/validation/document-id";
import {
  dollarAmountPattern,
  dollarsToCents,
} from "@/lib/validation/dollar-amount";
import { pastOrTodaySchema } from "@/lib/validation/past-day";
import { manualPaymentCurrencies } from "@/lib/validation/payment";
import {
  maxPaymentRequestItems,
  maxPaymentRequestNoteLength,
  paymentRequestWorkItemIdsSchema,
  totalOf,
} from "@/lib/validation/payment-request";
import { customPlanId, offeredPlanIds } from "@/lib/validation/subscription";

// Custom plans are set up by an admin, never bought from the portal.
export const planCheckoutSchema = z.enum(offeredPlanIds);

// Stripe's limits for a USD Checkout, in cents.
const minimumChargeCents = 50;
const maximumChargeCents = 99_999_999;

const maximumChargeMessage = "A payment link can't be more than $999,999.99.";

// Admins type dollars the way they'd write them ("$2,375.50"); Stripe wants cents.
const amountInCentsSchema = z
  .string()
  .trim()
  .regex(dollarAmountPattern, {
    error: "Enter an amount in dollars, like 2375 or 2,375.50.",
  })
  .transform(dollarsToCents)
  .pipe(
    z
      .number()
      .int()
      .min(minimumChargeCents, {
        error: "Stripe can't charge less than $0.50.",
      })
      .max(maximumChargeCents, { error: maximumChargeMessage }),
  );

// A running total while the admin types: amounts that don't parse yet count
// as nothing.
export const previewTotalCents = (amounts: readonly string[]): number =>
  amounts.reduce(
    (total, amount) =>
      total + (amountInCentsSchema.safeParse(amount).data ?? 0),
    0,
  );

// Shown to the client on Checkout and their receipts or invoices.
const checkoutLabelSchema = (missingMessage: string) =>
  z.string().trim().min(1, { error: missingMessage }).max(120);

// Every line is a service the studio performs; the app never sells or hands
// over software. Wording that reads as a handover of files or code, or as a
// software product, would blur that, so it is kept off billed lines.
const handoverPattern =
  /\b(source[- ]?code|zip|binar(y|ies)|apk|ipa|aab|licen[cs]es?|download(able|s)?|theme files?|template files?)\b/i;

const softwareProductPattern = /\bsoftware\b/i;

const handoverMessage =
  "Bill services only. A handover of code or files isn't billed through the app.";

const softwareProductMessage =
  "Describe the service (design, engineering, integration, hosting), not a software product.";

const serviceWordingIssue = (description: string): string | undefined => {
  if (handoverPattern.test(description)) return handoverMessage;
  if (softwareProductPattern.test(description)) return softwareProductMessage;
  return undefined;
};

const refineServiceWording = (
  { description }: { description: string },
  context: z.RefinementCtx,
) => {
  const issue = serviceWordingIssue(description);
  if (!issue) return;
  context.addIssue({ code: "custom", message: issue, path: ["description"] });
};

const lineItemSchema = z
  .object({
    description: checkoutLabelSchema("Describe what this line is for."),
    amount: amountInCentsSchema,
  })
  .superRefine(refineServiceWording);

// The four SOW phases fit well within this.
const maximumLineItems = 8;

// One Checkout, one line per separately stated service, so a build is never
// billed as a lump-sum software charge.
export const paymentLinkSchema = z.object({
  lineItems: z
    .array(lineItemSchema)
    .min(1, { error: "Add at least one line." })
    .max(maximumLineItems, {
      error: `A payment link can have up to ${maximumLineItems} lines.`,
    })
    .refine((lines) => totalOf(lines) <= maximumChargeCents, {
      error: maximumChargeMessage,
    }),
});

const planNameSchema = checkoutLabelSchema("Name the plan, like Website care.");

// A monthly plan is one recurring service line: the amount is charged every
// month before tax, and the description names the plan.
export const monthlyPlanLinkSchema = z
  .object({ description: planNameSchema, amount: amountInCentsSchema })
  .superRefine(refineServiceWording);

const paymentRequestItemsSchema = z
  .array(
    z
      .object({
        description: checkoutLabelSchema("Describe the service."),
        amount: amountInCentsSchema,
      })
      .superRefine(refineServiceWording),
  )
  .min(1, { error: "Add at least one service." })
  .max(maxPaymentRequestItems, {
    error: `A request can list up to ${maxPaymentRequestItems} services.`,
  })
  .refine((items) => totalOf(items) <= maximumChargeCents, {
    error: "The total can't be more than $999,999.99.",
  });

// Shown to the client above the services; empty means none.
const paymentRequestNoteSchema = z
  .string()
  .trim()
  .max(maxPaymentRequestNoteLength)
  .transform((note) => note || undefined);

// open: the client pays in the portal. paid: the client already paid outside
// Stripe, and the admin records it as settled.
export const paymentRequestSettlements = ["open", "paid"] as const;

// open: the client starts the plan in the portal. paid: it already runs
// outside Stripe. canceled: it ran outside Stripe and has ended.
export const planRequestSettlements = ["open", "paid", "canceled"] as const;

// What the portal charges in: the studio's billing currency on Checkout.
export const portalCurrency = billingCurrency;

// Checkout charges in the studio's billing currency, so a request the client
// pays in the portal is in it whatever the form held; money that moved
// outside Stripe may be in any of the manual payment currencies.
const inChargedCurrency = <
  History extends { status: string; currency: string },
>(
  history: History,
): History =>
  history.status === "open"
    ? { ...history, currency: portalCurrency }
    : history;

// The day the request was made and whether it is already settled. For a
// settled one the day is also when it was paid or the plan started.
export const paymentRequestHistorySchema = z
  .object({
    date: pastOrTodaySchema,
    status: z.enum(paymentRequestSettlements),
    currency: z.enum(manualPaymentCurrencies),
  })
  .transform(inChargedCurrency);

const missingEndMessage = "Enter the day the plan ended.";
const endBeforeStartMessage = "The plan can't end before it started.";

// The end day is typed only for an ended plan, so it is checked only then.
const refinePlanEnd = (
  { status, date, endedOn }: { status: string; date: Date; endedOn: string },
  context: z.RefinementCtx,
) => {
  if (status !== "canceled") return;
  const parsed = pastOrTodaySchema.safeParse(endedOn);
  const message = parsed.success
    ? parsed.data < date
      ? endBeforeStartMessage
      : undefined
    : endedOn.trim()
      ? (parsed.error.issues[0]?.message ?? missingEndMessage)
      : missingEndMessage;
  if (message) context.addIssue({ code: "custom", message, path: ["endedOn"] });
};

export const planRequestHistorySchema = z
  .object({
    date: pastOrTodaySchema,
    status: z.enum(planRequestSettlements),
    currency: z.enum(manualPaymentCurrencies),
    endedOn: z.string(),
  })
  .superRefine(refinePlanEnd)
  .transform(({ endedOn, ...history }) => ({
    ...inChargedCurrency(history),
    endedOn:
      history.status === "canceled"
        ? pastOrTodaySchema.parse(endedOn)
        : undefined,
  }));

// An itemised request the client pays from their portal. Each service is
// one line on Checkout; the total must still fit one Checkout payment.
export const paymentRequestFormSchema = z.object({
  items: paymentRequestItemsSchema,
  note: paymentRequestNoteSchema,
  // Set when the admin bills selected work items; never typed by them.
  workItemIds: paymentRequestWorkItemIdsSchema.optional(),
  // Left out, the request is dated now and waits for the client.
  history: paymentRequestHistorySchema.optional(),
});

// A monthly plan the client starts from their portal, or one the studio
// records as running or ended outside Stripe.
export const planRequestFormSchema = z
  .object({
    // One of the monthly services, or a plan of the admin's own.
    plan: z.enum([...offeredPlanIds, customPlanId]).default(customPlanId),
    description: planNameSchema,
    amount: amountInCentsSchema,
    // Left out, the plan is dated now and waits for the client.
    history: planRequestHistorySchema.optional(),
  })
  .superRefine(refineServiceWording);

// What a project select holds for "no project". Firestore reserves ids like
// this, so no project can have it.
export const noProjectLink = "__none__";

const projectLinkSchema = z
  .string()
  .refine((id) => id === noProjectLink || isDocumentId(id), {
    error: "That project isn't valid.",
  })
  .transform((id) => (id === noProjectLink ? null : id));

// Every field an admin can change on a payment request. The note and the
// project link always apply; the services and history only while Stripe
// holds nothing for the request, so they are left out otherwise.
export const paymentRequestEditSchema = z.object({
  note: paymentRequestNoteSchema,
  projectRequestId: projectLinkSchema,
  items: paymentRequestItemsSchema.optional(),
  history: paymentRequestHistorySchema.optional(),
});

// The same for a plan request, which has no note.
export const planRequestEditSchema = z
  .object({
    projectRequestId: projectLinkSchema,
    description: planNameSchema.optional(),
    amount: amountInCentsSchema.optional(),
    history: planRequestHistorySchema.optional(),
  })
  .superRefine(({ description }, context) => {
    if (description) refineServiceWording({ description }, context);
  });

export type PaymentRequestFormInput = z.input<typeof paymentRequestFormSchema>;
export type ParsedPaymentRequestForm = z.output<
  typeof paymentRequestFormSchema
>;
export type PaymentRequestHistoryInput = z.input<
  typeof paymentRequestHistorySchema
>;
export type PaymentRequestHistory = z.output<
  typeof paymentRequestHistorySchema
>;
export type PaymentRequestEditInput = z.input<typeof paymentRequestEditSchema>;
export type PaymentRequestEdit = z.output<typeof paymentRequestEditSchema>;

export type PlanRequestFormInput = z.input<typeof planRequestFormSchema>;
export type ParsedPlanRequestForm = z.output<typeof planRequestFormSchema>;
export type PlanRequestHistoryInput = z.input<typeof planRequestHistorySchema>;
export type PlanRequestHistory = z.output<typeof planRequestHistorySchema>;
export type PlanRequestEditInput = z.input<typeof planRequestEditSchema>;
export type PlanRequestEdit = z.output<typeof planRequestEditSchema>;

// Changing a running custom plan only touches its price.
export const planAmountSchema = z.object({ amount: amountInCentsSchema });

export type PlanAmountInput = z.input<typeof planAmountSchema>;
export type PlanAmount = z.output<typeof planAmountSchema>;

export type PaymentLinkInput = z.input<typeof paymentLinkSchema>;
export type PaymentLink = z.output<typeof paymentLinkSchema>;
export type PaymentLineItemInput = PaymentLinkInput["lineItems"][number];
export type PaymentLineItem = PaymentLink["lineItems"][number];

export type MonthlyPlanLinkInput = z.input<typeof monthlyPlanLinkSchema>;
export type MonthlyPlanLink = z.output<typeof monthlyPlanLinkSchema>;

// Whether a plan charges the saved payment method each month or emails an
// invoice the client pays themselves.
export const autoPaySchema = z.boolean();
