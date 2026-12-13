import { z } from "zod";
import type { Payment, PaymentStatus } from "@/lib/types/models";
import {
  dollarAmountPattern,
  dollarsToCents,
} from "@/lib/validation/dollar-amount";
import { pastOrTodaySchema } from "@/lib/validation/past-day";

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
  // The Stripe invoice or payment ID an admin linked to a manual payment, as
  // they entered it. Set only once the server found it paid in Stripe, so
  // the client can get Stripe's receipt.
  stripeReference: z.string().min(1).optional(),
});

export const isRecordedByStudio = ({ source }: Pick<Payment, "source">) =>
  source === "manual";

export const isLinkedToStripe = ({
  source,
  stripeReference,
}: Pick<Payment, "source" | "stripeReference">) =>
  source === "manual" && stripeReference !== undefined;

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

// A payment made outside Stripe has none at all, unless the admin linked it
// to the Stripe payment it was.
export const hasReceipt = (
  payment: Pick<Payment, "source" | "status" | "stripeReference">,
) =>
  (payment.source === "stripe" || isLinkedToStripe(payment)) &&
  statusesWithReceipt.includes(payment.status);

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

const amountFormatMessage = "Enter an amount, like 2375 or 2,375.50.";

const manualAmountSchema = z
  .string({ error: amountFormatMessage })
  .trim()
  .regex(dollarAmountPattern, { error: amountFormatMessage })
  .transform(dollarsToCents)
  .pipe(
    z
      .number()
      .int()
      .min(1, { error: "Enter an amount above zero." })
      .max(maximumManualPaymentCents, {
        error: "A payment can't be more than 999,999.99.",
      }),
  );

// Invoices and PaymentIntents are what Stripe keeps receipts for; a charge
// is looked up through its PaymentIntent.
const stripeReferenceSchema = z
  .string()
  .trim()
  .regex(/^(in|pi|ch)_[A-Za-z0-9]+$/, {
    error: "Enter a Stripe invoice (in_…) or payment (pi_… or ch_…) ID.",
  });

const manualPaymentFieldsSchema = z.object({
  // Kept as typed until we know whether Stripe's values replace them.
  amount: z.string().optional(),
  currency: z.enum(manualPaymentCurrencies).default("usd"),
  paidOn: z.string().optional(),
  note: z.preprocess(
    blankToUndefined,
    z.string().trim().max(maxPaymentNoteLength).optional(),
  ),
  stripeReference: z.string().optional(),
});

export type TypedManualPayment = {
  amount: number;
  currency: (typeof manualPaymentCurrencies)[number];
  paidOn: Date;
  note?: string;
  stripeReference?: undefined;
};

// Stripe's amount, currency and paid date win, so the form's are dropped.
export type LinkedManualPayment = { stripeReference: string; note?: string };

export const isLinkedInput = (
  input: TypedManualPayment | LinkedManualPayment,
): input is LinkedManualPayment => input.stripeReference !== undefined;

const parseField = <Output>(
  schema: z.ZodType<Output, unknown>,
  value: unknown,
  path: string,
  context: z.RefinementCtx,
): Output | undefined => {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  for (const { message } of result.error.issues) {
    context.addIssue({ code: "custom", message, path: [path] });
  }
  return undefined;
};

// What an admin types to record a payment made outside Stripe. With a
// Stripe ID, Stripe's own record fills in the rest.
export const manualPaymentInputSchema = manualPaymentFieldsSchema.transform(
  (
    { amount, currency, paidOn, note, stripeReference },
    context,
  ): TypedManualPayment | LinkedManualPayment => {
    if (stripeReference?.trim()) {
      const reference = parseField(
        stripeReferenceSchema,
        stripeReference,
        "stripeReference",
        context,
      );
      return reference === undefined
        ? z.NEVER
        : { stripeReference: reference, note };
    }
    const cents = parseField(manualAmountSchema, amount, "amount", context);
    const day = parseField(pastOrTodaySchema, paidOn, "paidOn", context);
    if (cents === undefined || day === undefined) return z.NEVER;
    return { amount: cents, currency, paidOn: day, note };
  },
);
