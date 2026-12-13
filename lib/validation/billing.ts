import { z } from "zod";
import {
  maxPaymentRequestItems,
  maxPaymentRequestNoteLength,
  paymentRequestWorkItemIdsSchema,
  totalOf,
} from "@/lib/validation/payment-request";
import { catalogPlanIds } from "@/lib/validation/subscription";

// Custom plans are set up by an admin, never bought from the portal.
export const planCheckoutSchema = z.enum(catalogPlanIds);

// Stripe's limits for a USD Checkout, in cents.
const minimumChargeCents = 50;
const maximumChargeCents = 99_999_999;

// Commas only as thousands separators, so "100,50" (a decimal comma) is
// rejected instead of being read as $10,050.
const dollarAmountPattern = /^\$?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/;

const toCents = (dollars: string) =>
  Math.round(Number(dollars.replace(/[$,]/g, "")) * 100);

const maximumChargeMessage = "A payment link can't be more than $999,999.99.";

// Admins type dollars the way they'd write them ("$2,375.50"); Stripe wants cents.
const amountInCentsSchema = z
  .string()
  .trim()
  .regex(dollarAmountPattern, {
    error: "Enter an amount in dollars, like 2375 or 2,375.50.",
  })
  .transform(toCents)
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

// A monthly plan is one recurring service line: the amount is charged every
// month before tax, and the description names the plan.
export const monthlyPlanLinkSchema = z
  .object({
    description: checkoutLabelSchema("Name the plan, like Website care."),
    amount: amountInCentsSchema,
  })
  .superRefine(refineServiceWording);

// An itemised request the client pays from their portal. Each service is
// one line on Checkout; the total must still fit one Checkout payment.
export const paymentRequestFormSchema = z.object({
  items: z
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
    }),
  // Shown to the client above the services; empty means none.
  note: z
    .string()
    .trim()
    .max(maxPaymentRequestNoteLength)
    .transform((note) => note || undefined),
  // Set when the admin bills selected work items; never typed by them.
  workItemIds: paymentRequestWorkItemIdsSchema.optional(),
});

export type PaymentRequestFormInput = z.input<typeof paymentRequestFormSchema>;
export type ParsedPaymentRequestForm = z.output<
  typeof paymentRequestFormSchema
>;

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
