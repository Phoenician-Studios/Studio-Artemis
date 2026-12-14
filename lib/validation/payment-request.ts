import { z } from "zod";
import { isDocumentId } from "@/lib/validation/document-id";
import { paymentSources } from "@/lib/validation/payment";
import { maxWorkItemImportRows } from "@/lib/validation/work-item";
import type {
  PaymentRequest,
  PaymentRequestStatus,
  PaymentStatus,
} from "@/lib/types/models";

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

export const maxPaymentRequestItemDescriptionLength = 120;

// Shown on Checkout and the client's receipt, so it matches Stripe's limits.
export const paymentRequestItemSchema = z.object({
  description: z.string().min(1).max(maxPaymentRequestItemDescriptionLength),
  // Smallest currency unit (cents).
  amount: z.number().int().positive(),
});

export const maxPaymentRequestNoteLength = 500;

// Studios usually bill a client's uploaded sheet whole, at one price, so a
// request takes as many items as one import holds. Pricing each item on its
// own line is still capped by maxPaymentRequestItems.
export const maxPaymentRequestWorkItems = maxWorkItemImportRows;

const hasNoRepeats = (ids: readonly string[]) =>
  new Set(ids).size === ids.length;

// The client's work items (changes and bug reports) a request bills.
export const paymentRequestWorkItemIdsSchema = z
  .array(z.string().refine(isDocumentId))
  .min(1, { error: "Choose at least one change to bill." })
  .max(maxPaymentRequestWorkItems, {
    error: `A request can bill up to ${maxPaymentRequestWorkItems} changes.`,
  })
  .refine(hasNoRepeats, { error: "Each change can be billed only once." });

// Typed structurally, since the schema below refines with it.
export const totalOf = (items: readonly { amount: number }[]) =>
  items.reduce((total, { amount }) => total + amount, 0);

export const paymentRequestSchema = z
  .object({
    // Requests are paid from the portal, so the client always has an account.
    uid: z.string().min(1),
    // Set when the admin requested it from a project request.
    projectRequestId: z.string().min(1).optional(),
    // Set when the admin billed some of the client's work items. Older
    // requests have none.
    workItemIds: paymentRequestWorkItemIdsSchema.optional(),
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
    // Requests stored before manual ones existed have no source; all were
    // paid through Checkout. A manual one was settled outside Stripe and
    // recorded by an admin, with its money as a manual payment.
    source: z.enum(paymentSources).default("stripe"),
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
  // Recorded by the studio, so no Checkout ever settles it.
  if (stored.source === "manual") return undefined;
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

// Money the studio recorded moved outside Stripe, so only a request paid
// through Checkout has a receipt.
export const paymentRequestHasReceipt = ({
  source,
  status,
}: Pick<PaymentRequest, "source" | "status">): boolean =>
  source === "stripe" && status === "paid";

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

// Stripe holds the truth about a request once a Checkout touched it or it
// left open: its amount, status and dates are then the webhook's alone.
export const isStripeBackedPaymentRequest = ({
  source,
  status,
  checkoutSessionId,
  failedCheckoutSessionIds = [],
}: Pick<
  PaymentRequest,
  "source" | "status" | "checkoutSessionId" | "failedCheckoutSessionIds"
>): boolean =>
  checkoutSessionId !== undefined ||
  failedCheckoutSessionIds.length > 0 ||
  (source === "stripe" && status !== duePaymentRequestStatus);
