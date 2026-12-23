import type {
  Payment,
  PaymentRequest,
  PaymentRequestStatus,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
} from "@/lib/types/models";

// What points at a project: the same lists the admin's request page shows.
export type ProjectBillingRecords = {
  request: Pick<ProjectRequest, "agreement">;
  payments: readonly Pick<Payment, "id">[];
  paymentRequests: readonly Pick<PaymentRequest, "status">[];
  subscriptionRequests: readonly Pick<SubscriptionRequest, "status">[];
  plans: readonly Pick<Subscription, "id">[];
};

// A canceled request never took money, so it doesn't keep a project.
const isLive = ({ status }: { status: PaymentRequestStatus }) =>
  status !== "canceled";

/**
 * Whether an admin may delete a project. Payments, plans and live requests
 * point at it, so deleting it would orphan the billing record. That includes
 * payments the studio recorded, which the admin can delete first. A signed
 * agreement is a contract, so it stays too.
 */
export const isProjectDeletable = ({
  request,
  payments,
  paymentRequests,
  subscriptionRequests,
  plans,
}: ProjectBillingRecords) =>
  !request.agreement?.signature &&
  payments.length === 0 &&
  plans.length === 0 &&
  !paymentRequests.some(isLive) &&
  !subscriptionRequests.some(isLive);
