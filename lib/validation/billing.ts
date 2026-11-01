import { z } from "zod";
import { subscriptionPlans } from "@/lib/validation/subscription";

export const planCheckoutSchema = z.enum(subscriptionPlans);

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

export const paymentLinkSchema = z.object({
  amount: amountInCentsSchema,
  // Shown to the client on Checkout and their receipt.
  description: z
    .string()
    .trim()
    .min(1, { error: "Describe what the payment is for." })
    .max(120),
});

export type PaymentLinkInput = z.input<typeof paymentLinkSchema>;
export type PaymentLink = z.output<typeof paymentLinkSchema>;
