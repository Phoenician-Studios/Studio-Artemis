import { billingCurrency } from "@/lib/stripe/catalog";
import type {
  Agreement,
  PaymentRequest,
  ProjectRequest,
} from "@/lib/types/models";
import { totalOf } from "@/lib/validation/payment-request";

// From the terms: up to $1,000 is paid in full before work begins, and
// anything larger takes a 50% deposit.
export const paidInFullUpToCents = 100_000;

type OneTimePrice = Pick<Agreement, "oneTimeLines">;

const takesDeposit = ({ oneTimeLines }: OneTimePrice) =>
  totalOf(oneTimeLines) > paidInFullUpToCents;

// Billed line by line, so each service stays separately stated. An odd cent
// goes on the deposit, and the balance is whatever is left.
const firstPaymentItems = (agreement: OneTimePrice) =>
  agreement.oneTimeLines.map(({ name, amount }) =>
    takesDeposit(agreement)
      ? { description: `${name} (50% deposit)`, amount: Math.ceil(amount / 2) }
      : { description: name, amount },
  );

export type PaymentSchedule = {
  totalCents: number;
  firstCents: number;
  /** Zero when the first payment covers everything. */
  balanceCents: number;
};

export const paymentScheduleOf = (agreement: OneTimePrice): PaymentSchedule => {
  const totalCents = totalOf(agreement.oneTimeLines);
  const firstCents = totalOf(firstPaymentItems(agreement));
  return { totalCents, firstCents, balanceCents: totalCents - firstCents };
};

// Fixed by the project, so signing can only ever ask for it once.
export const firstPaymentRequestId = (projectRequestId: string) =>
  `agreement-${projectRequestId}`;

/** What the client is asked to pay the moment they sign. */
export const firstPaymentRequest = (
  { id, agreement }: Pick<ProjectRequest, "id"> & { agreement: Agreement },
  uid: string,
  createdAt: Date,
): PaymentRequest => {
  const items = firstPaymentItems(agreement);
  return {
    id: firstPaymentRequestId(id),
    uid,
    projectRequestId: id,
    items,
    amount: totalOf(items),
    currency: billingCurrency,
    note: "The first payment under your signed agreement.",
    status: "open",
    source: "stripe",
    createdAt,
  };
};
