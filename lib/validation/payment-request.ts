import { z } from "zod";
import type {
  PaymentRequest,
  PaymentRequestStatus,
  PaymentStatus,
} from "@/lib/types/models";
import { lineItemCategorySchema } from "@/lib/validation/line-item-category";

// open: waiting for the client. processing: Checkout finished but the money
// is still moving (bank debits). paid and canceled are final, except that a
// payment landing after a cancel is still recorded.
export const paymentRequestStatuses = [
  "open",
  "processing",
  "paid",
  "canceled",
] as const;

// Stripe allows up to 100 Checkout lines; a quote never needs that many.
export const maxPaymentRequestItems = 20;

// Shown on Checkout and the client's receipt, so it matches Stripe's limits.
export const paymentRequestItemSchema = z.object({
  // Sets the line's tax code. Missing only on requests sent before items had
  // categories; those bill under the account's preset tax code.
  category: lineItemCategorySchema.optional(),
  description: z.string().min(1).max(120),
  // Smallest currency unit (cents).
  amount: z.number().int().positive(),
});

export const maxPaymentRequestNoteLength = 500;

// Typed structurally, since the schema below refines with it.
export const totalOf = (items: readonly { amount: number }[]) =>
  items.reduce((total, { amount }) => total + amount, 0);

export const paymentRequestSchema = z
  .object({
    // Requests are paid from the portal, so the client always has an account.
    uid: z.string().min(1),
    // Set when the admin requested it from a project request.
    projectRequestId: z.string().min(1).optional(),
    items: z.array(paymentRequestItemSchema).min(1).max(maxPaymentRequestItems),
    // The sum of the items, stored so lists and queries needn't add them up.
    amount: z.number().int().positive(),
    currency: z.string().length(3).toLowerCase(),
    note: z.string().max(maxPaymentRequestNoteLength).optional(),
    status: z.enum(paymentRequestStatuses),
    createdAt: z.date(),
    // The Checkout Session that paid it (or is still paying it).
    checkoutSessionId: z.string().min(1).optional(),
    // Checkouts whose bank debit failed. They stay "complete" in Stripe, so
    // a new attempt must look past them, and their late events are ignored.
    failedCheckoutSessionIds: z.array(z.string().min(1)).optional(),
    paidAt: z.date().optional(),
    // What Stripe charged, tax included, once paid. It differs from amount
    // (the services' subtotal) when Stripe Tax added sales tax.
    paidAmount: z.number().int().nonnegative().optional(),
    canceledAt: z.date().optional(),
  })
  .refine(({ items, amount }) => totalOf(items) === amount, {
    error: "A payment request's amount must be the sum of its items.",
    path: ["amount"],
  });

type CheckoutPayment = {
  status: PaymentStatus;
  checkoutSessionId: string;
  // What Checkout charged, tax included (smallest currency unit).
  amount: number;
  // When Stripe reported it.
  at: Date;
};

// What a Checkout payment does to its request, or undefined when it changes
// nothing. Stripe may deliver events late or twice, so a request only moves
// forward. A payment that lands after a cancel is kept: the money moved.
export const paymentRequestAfterPayment = (
  stored: PaymentRequest,
  { status, checkoutSessionId, amount, at }: CheckoutPayment,
): PaymentRequest | undefined => {
  const failedSessionIds = stored.failedCheckoutSessionIds ?? [];
  const hasFailed = failedSessionIds.includes(checkoutSessionId);
  switch (status) {
    case "paid":
      if (stored.status === "paid") return undefined;
      return {
        ...stored,
        status: "paid",
        checkoutSessionId,
        paidAt: at,
        paidAmount: amount,
      };
    case "pending":
      if (hasFailed) return undefined;
      if (stored.status !== "open" && stored.status !== "canceled") {
        return undefined;
      }
      return { ...stored, status: "processing", checkoutSessionId };
    case "failed": {
      if (hasFailed || stored.status === "paid") return undefined;
      const withFailure = {
        ...stored,
        failedCheckoutSessionIds: [...failedSessionIds, checkoutSessionId],
      };
      const wasProcessingThisSession =
        stored.status === "processing" &&
        stored.checkoutSessionId === checkoutSessionId;
      if (!wasProcessingThisSession) return withFailure;
      // The repository drops undefined fields, so the failed session goes.
      return { ...withFailure, status: "open", checkoutSessionId: undefined };
    }
    case "refunded":
      return undefined;
  }
};

// Waiting on the client: what the portal badge and banner count.
export const duePaymentRequestStatus = "open" satisfies PaymentRequestStatus;

export const isPaymentRequestDue = (
  status: PaymentRequestStatus,
): status is typeof duePaymentRequestStatus =>
  status === duePaymentRequestStatus;

// Only an open request can still be paid or canceled.
export type ClosedPaymentRequestStatus = Exclude<
  PaymentRequestStatus,
  typeof duePaymentRequestStatus
>;

// Money may already be moving once Checkout finishes, so only an untouched
// request can be withdrawn.
export const canCancelPaymentRequest = (
  status: PaymentRequestStatus,
): status is typeof duePaymentRequestStatus =>
  status === duePaymentRequestStatus;

// What the client paid, or will be asked for before any tax: the request's
// subtotal until Stripe reports the charged total.
export const chargedAmountOf = ({
  amount,
  paidAmount,
}: Pick<PaymentRequest, "amount" | "paidAmount">): number =>
  paidAmount ?? amount;

// The tax Stripe added on top of the services, once paid; zero before then
// or when nothing was taxable.
export const taxPaidOn = (
  request: Pick<PaymentRequest, "amount" | "paidAmount">,
): number => chargedAmountOf(request) - request.amount;
