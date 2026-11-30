import { z } from "zod";
import type { PaymentStatus } from "@/lib/types/models";

export const paymentStatuses = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;

export const paymentSchema = z.object({
  // Null when an admin bills a project request whose client has no account.
  uid: z.string().min(1).nullable(),
  // Set on payments an admin requested from a project request.
  projectRequestId: z.string().min(1).optional(),
  // Set on payments made from a payment request in the portal.
  paymentRequestId: z.string().min(1).optional(),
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

// Stripe doesn't guarantee delivery order, so a late event must not move a
// payment backwards: a pending charge can settle either way, a failed one can
// still be paid on retry, and a paid one can only be refunded.
const nextPaymentStatuses: Record<PaymentStatus, readonly PaymentStatus[]> = {
  pending: paymentStatuses,
  failed: ["failed", "paid"],
  paid: ["paid", "refunded"],
  refunded: ["refunded"],
};

export const canTransitionPayment = (from: PaymentStatus, to: PaymentStatus) =>
  nextPaymentStatuses[from].includes(to);

// Stripe keeps a receipt for every charge that went through, refunded ones
// included; a pending or failed payment has none yet.
const statusesWithReceipt: readonly PaymentStatus[] = ["paid", "refunded"];

export const hasReceipt = (status: PaymentStatus) =>
  statusesWithReceipt.includes(status);
