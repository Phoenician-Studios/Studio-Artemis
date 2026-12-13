import { z } from "zod";
import type { Payment, PaymentStatus } from "@/lib/types/models";
import { pastCalendarDateSchema } from "@/lib/validation/calendar-date";
import {
  dollarAmountPattern,
  dollarsToCents,
} from "@/lib/validation/dollar-amount";

export const paymentStatuses = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;

// Stripe payments are written only by the webhook and checkout code. Manual
// ones are what the client paid the studio outside Stripe (a bank transfer,
// cash, an earlier invoice), recorded by an admin.
export const paymentSources = ["stripe", "manual"] as const;

export const maxPaymentNoteLength = 200;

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
  // When the payment was made. A manual payment's is the day it was paid.
  createdAt: z.date(),
  // Payments stored before manual ones existed have no source; all came
  // from Stripe.
  source: z.enum(paymentSources).default("stripe"),
  // The admin's own words on a manual payment.
  note: z.string().max(maxPaymentNoteLength).optional(),
});

export const isRecordedByStudio = ({ source }: Pick<Payment, "source">) =>
  source === "manual";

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

// A payment made outside Stripe has none at all.
export const hasReceipt = ({
  source,
  status,
}: Pick<Payment, "source" | "status">) =>
  source === "stripe" && statusesWithReceipt.includes(status);

export type PaidTotal = { currency: string; amount: number };

// What a client has paid so far, Stripe and manual alike. Amounts in
// different currencies can't be added up, so each gets its own total.
export const paidTotalsOf = (
  payments: readonly Pick<Payment, "amount" | "currency" | "status">[],
): PaidTotal[] => {
  const totals = new Map<string, number>();
  for (const { amount, currency, status } of payments) {
    if (status !== "paid") continue;
    totals.set(currency, (totals.get(currency) ?? 0) + amount);
  }
  return [...totals].map(([currency, amount]) => ({ currency, amount }));
};

// Two-decimal currencies only, so the typed amount converts to cents.
export const manualPaymentCurrencies = [
  "usd",
  "eur",
  "gbp",
  "cad",
  "aud",
] as const;

const maximumManualPaymentCents = 99_999_999;

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

// What an admin types to record a payment made outside Stripe.
export const manualPaymentInputSchema = z.object({
  amount: z
    .string()
    .trim()
    .regex(dollarAmountPattern, {
      error: "Enter an amount, like 2375 or 2,375.50.",
    })
    .transform(dollarsToCents)
    .pipe(
      z
        .number()
        .int()
        .min(1, { error: "Enter an amount above zero." })
        .max(maximumManualPaymentCents, {
          error: "A payment can't be more than 999,999.99.",
        }),
    ),
  currency: z.enum(manualPaymentCurrencies).default("usd"),
  paidOn: pastCalendarDateSchema("Enter the date it was paid."),
  note: z.preprocess(
    blankToUndefined,
    z.string().trim().max(maxPaymentNoteLength).optional(),
  ),
});
