import { z } from "zod";

export const paymentStatuses = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;

export const paymentSchema = z.object({
  uid: z.string().min(1),
  // One of these is set: Checkout covers deposits and one-off payments,
  // invoices cover subscription charges.
  checkoutSessionId: z.string().min(1).nullable(),
  invoiceId: z.string().min(1).nullable(),
  paymentIntentId: z.string().min(1).nullable(),
  // Smallest currency unit (cents), as Stripe reports it.
  amount: z.number().int().nonnegative(),
  currency: z.string().length(3).toLowerCase(),
  description: z.string(),
  status: z.enum(paymentStatuses),
  createdAt: z.date(),
});
