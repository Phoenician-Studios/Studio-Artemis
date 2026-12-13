import type { PaymentRequest, PaymentRequestStatus } from "@/lib/types/models";

// billed: on a request the client hasn't paid yet (open, or paying now).
export type WorkItemBillingStatus = "billed" | "paid";

export type WorkItemBillingState = {
  status: WorkItemBillingStatus;
  paymentRequestId: string;
};

// Keyed by work item id. Items no live request bills are absent.
export type WorkItemBillingStates = ReadonlyMap<string, WorkItemBillingState>;

type BillingRequest = Pick<PaymentRequest, "id" | "status" | "workItemIds">;

// A canceled request frees its items to be billed again.
const billingStatusFor: Record<
  PaymentRequestStatus,
  WorkItemBillingStatus | undefined
> = {
  open: "billed",
  processing: "billed",
  paid: "paid",
  canceled: undefined,
};

// The service refuses to bill an item twice, but older data may overlap. A
// paid request wins then: the money for the item has already arrived.
const outranks = (
  candidate: WorkItemBillingState,
  current: WorkItemBillingState | undefined,
) => !current || (candidate.status === "paid" && current.status !== "paid");

/** What each work item is billed on, from the client's payment requests. */
export const workItemBillingStates = (
  requests: readonly BillingRequest[],
): WorkItemBillingStates => {
  const states = new Map<string, WorkItemBillingState>();
  for (const { id, status, workItemIds = [] } of requests) {
    const billingStatus = billingStatusFor[status];
    if (!billingStatus) continue;
    const state = { status: billingStatus, paymentRequestId: id };
    for (const workItemId of workItemIds) {
      if (outranks(state, states.get(workItemId))) {
        states.set(workItemId, state);
      }
    }
  }
  return states;
};
