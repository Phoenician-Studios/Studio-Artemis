import type { ClosedPaymentRequestStatus } from "@/lib/validation/payment-request";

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
