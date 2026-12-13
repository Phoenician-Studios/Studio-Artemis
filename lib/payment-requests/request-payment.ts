import { describePaymentRequest } from "@/lib/content/payment-requests";
import type { Payment, PaymentData, PaymentRequest } from "@/lib/types/models";
import { isRecordedByStudio } from "@/lib/validation/payment";

// How a request's manual payment follows the request. The repository applies
// it in the same transaction that reads the request, so the payment always
// matches the request as stored, whatever order overlapping saves finish in.
export type RequestPaymentSync = {
  paymentIdOf: (paymentRequestId: string) => string;
  // Undefined while the request has no money the studio recorded.
  paymentOf: (request: PaymentRequest) => PaymentData | undefined;
  // Other payments of the request that its own payment replaces.
  supersedes: (payment: Payment) => boolean;
};

const isSettledByStudio = ({
  source,
  status,
}: Pick<PaymentRequest, "source" | "status">) =>
  source === "manual" && status === "paid";

// One id per request, so overlapping saves of it write the same document
// instead of each creating one and counting its money twice.
export const requestPaymentIdOf = (paymentRequestId: string) =>
  `request-${paymentRequestId}`;

// The money of a request the studio recorded as paid, as the client's
// billing and the totals count it.
export const requestPaymentOf = (
  request: PaymentRequest,
): PaymentData | undefined => {
  if (!isSettledByStudio(request)) return undefined;
  return {
    uid: request.uid,
    projectRequestId: request.projectRequestId,
    paymentRequestId: request.id,
    checkoutSessionId: null,
    invoiceId: null,
    paymentIntentId: null,
    amount: request.paidAmount ?? request.amount,
    currency: request.currency,
    description: describePaymentRequest(request.items),
    status: "paid",
    createdAt: request.paidAt ?? request.createdAt,
    source: "manual",
  };
};

// Payments the studio recorded under generated ids before requests had their
// own are replaced; Stripe's payments for the request are never touched.
export const requestPaymentSync: RequestPaymentSync = {
  paymentIdOf: requestPaymentIdOf,
  paymentOf: requestPaymentOf,
  supersedes: isRecordedByStudio,
};
