import type { ClosedSubscriptionRequestStatus } from "@/lib/validation/subscription-request";

export class SubscriptionRequestNotFoundError extends Error {
  constructor(id: string) {
    super(`Subscription request ${id} does not exist.`);
    this.name = "SubscriptionRequestNotFoundError";
  }
}

// Started, withdrawn or already starting, so it can't be paid or withdrawn.
export class SubscriptionRequestClosedError extends Error {
  constructor(
    id: string,
    readonly status: ClosedSubscriptionRequestStatus,
  ) {
    super(`Subscription request ${id} is ${status}.`);
    this.name = "SubscriptionRequestClosedError";
  }
}
