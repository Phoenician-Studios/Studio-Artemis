import { z } from "zod";
import {
  maxPaymentRequestItems,
  maxPaymentRequestNoteLength,
  totalOf,
} from "@/lib/validation/payment-request";
import { catalogPlanIds } from "@/lib/validation/subscription";

// Custom plans are set up by an admin, never bought from the portal.
export const planCheckoutSchema = z.enum(catalogPlanIds);

// Stripe's limits for a USD Checkout line, in cents.
const minimumChargeCents = 50;
const maximumChargeCents = 99_999_999;

// Commas only as thousands separators, so "100,50" (a decimal comma) is
// rejected instead of being read as $10,050.
const dollarAmountPattern = /^\$?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/;

const toCents = (dollars: string) =>
  Math.round(Number(dollars.replace(/[$,]/g, "")) * 100);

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
      .max(maximumChargeCents, {
        error: "A payment link can't be more than $999,999.99.",
      }),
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

export const paymentLinkSchema = z.object({
  amount: amountInCentsSchema,
  description: checkoutLabelSchema("Describe what the payment is for."),
});

// Same fields as a payment link, so the admin fills in the same form: the
// amount is charged every month before tax, and the description names the
// plan.
export const monthlyPlanLinkSchema = z.object({
  amount: amountInCentsSchema,
  description: checkoutLabelSchema("Name the plan, like Website care."),
});

// An itemised request the client pays from their portal. Each service is
// one line on Checkout; the total must still fit one Checkout payment.
export const paymentRequestFormSchema = z.object({
  items: z
    .array(
      z.object({
        description: checkoutLabelSchema("Describe the service."),
        amount: amountInCentsSchema,
      }),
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

// Both link forms share their fields, so they share their parsed shape.
export type CheckoutLinkForm = PaymentLink;

export type CheckoutLinkSchema =
  typeof paymentLinkSchema | typeof monthlyPlanLinkSchema;
