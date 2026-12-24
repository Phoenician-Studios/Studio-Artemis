import { z } from "zod";

// Commas only as thousands separators, so "100,50" (a decimal comma) is
// rejected instead of being read as $10,050.
export const dollarAmountPattern = /^\$?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/;

// Admins type amounts the way they'd write them ("$2,375.50"); payments are
// stored in cents, as Stripe reports them.
export const dollarsToCents = (dollars: string) =>
  Math.round(Number(dollars.replace(/[$,]/g, "")) * 100);

// The other way, for a form that edits a stored amount: "1500" or "1250.50".
export const centsToDollars = (cents: number) =>
  cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);

// Stripe's limits for a USD Checkout, in cents.
const minimumChargeCents = 50;
export const maximumChargeCents = 99_999_999;

// Admins type dollars the way they'd write them ("$2,375.50"); Stripe wants cents.
export const amountInCentsSchema = z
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
      .max(maximumChargeCents, {
        error: "A payment can't be more than $999,999.99.",
      }),
  );
