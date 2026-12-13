import type { ClosedPaymentRequestStatus } from "@/lib/validation/payment-request";
import type { WorkItemBillingStatus } from "@/lib/work-items/billing-state";

export class PaymentRequestNotFoundError extends Error {
  constructor(id: string) {
    super(`Payment request ${id} does not exist.`);
    this.name = "PaymentRequestNotFoundError";
  }
}

// Paid, canceled or already being paid, so it can't be paid or withdrawn.
export class PaymentRequestClosedError extends Error {
  constructor(
    id: string,
    readonly status: ClosedPaymentRequestStatus,
  ) {
    super(`Payment request ${id} is ${status}.`);
    this.name = "PaymentRequestClosedError";
  }
}

// Requests are paid from the portal, so a guest's project request can't
// carry one until the client signs up.
export class ProjectRequestWithoutAccountError extends Error {
  constructor(projectRequestId: string) {
    super(`Project request ${projectRequestId} has no client account.`);
    this.name = "ProjectRequestWithoutAccountError";
  }
}

// A request only bills the client's own changes and bug reports.
export class WorkItemOfAnotherClientError extends Error {
  constructor(
    readonly workItemId: string,
    uid: string,
  ) {
    super(`Work item ${workItemId} doesn't belong to client ${uid}.`);
    this.name = "WorkItemOfAnotherClientError";
  }
}

// Already on a request that is awaiting payment or paid. Canceling that
// request frees the item.
export class WorkItemAlreadyBilledError extends Error {
  constructor(
    readonly workItemId: string,
    readonly status: WorkItemBillingStatus,
    readonly paymentRequestId: string,
  ) {
    super(
      `Work item ${workItemId} is already ${status} on payment request ${paymentRequestId}.`,
    );
    this.name = "WorkItemAlreadyBilledError";
  }
}
