import type { WorkItemBillingStatus } from "@/lib/work-items/billing-state";

export class WorkItemNotFoundError extends Error {
  constructor(id: string) {
    super(`Work item ${id} does not exist.`);
    this.name = "WorkItemNotFoundError";
  }
}

// Billed and paid items back a payment request, so they stay on record.
export class WorkItemBilledError extends Error {
  constructor(
    id: string,
    readonly billingStatus: WorkItemBillingStatus,
  ) {
    super(`Work item ${id} is ${billingStatus} and can't be deleted.`);
    this.name = "WorkItemBilledError";
  }
}
