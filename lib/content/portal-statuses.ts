import type {
  InvoiceStatus,
  PaymentRequestStatus,
  PaymentStatus,
  ProjectDeliveryStatus,
  ProjectRequest,
  ProjectRequestStatus,
  SubscriptionStatus,
  WorkItemStatus,
} from "@/lib/types/models";
import { deliveryStatusLabel } from "@/lib/content/project-delivery";
import { workItemStatusLabel } from "@/lib/content/work-item-labels";
import { deliveryStatusOf } from "@/lib/project-requests/delivery";

// Muted marks a record that is closed without anything left to happen.
export type StatusTone =
  "positive" | "attention" | "neutral" | "negative" | "muted";

export type StatusDisplay = { label: string; tone: StatusTone };

// Client-facing wording: the stored statuses are the studio's pipeline terms.
export const requestStatusDisplay: Record<ProjectRequestStatus, StatusDisplay> =
  {
    new: { label: "Received", tone: "neutral" },
    contacted: { label: "In discussion", tone: "attention" },
    quoted: { label: "Quote sent", tone: "attention" },
    won: { label: "Accepted", tone: "positive" },
    lost: { label: "Closed", tone: "neutral" },
  };

const deliveryStatusTones: Record<ProjectDeliveryStatus, StatusTone> = {
  not_started: "neutral",
  in_progress: "attention",
  in_review: "attention",
  on_hold: "muted",
  completed: "positive",
};

export const deliveryStatusDisplay = (
  status: ProjectDeliveryStatus,
): StatusDisplay => ({
  label: deliveryStatusLabel(status),
  tone: deliveryStatusTones[status],
});

// Once won, the client follows the work itself rather than the deal.
export const projectStatusDisplay = (
  project: Pick<ProjectRequest, "status" | "deliveryStatus">,
): StatusDisplay => {
  const deliveryStatus = deliveryStatusOf(project);
  return deliveryStatus
    ? deliveryStatusDisplay(deliveryStatus)
    : requestStatusDisplay[project.status];
};

export const paymentStatusDisplay: Record<PaymentStatus, StatusDisplay> = {
  pending: { label: "Pending", tone: "attention" },
  paid: { label: "Paid", tone: "positive" },
  failed: { label: "Failed", tone: "negative" },
  refunded: { label: "Refunded", tone: "neutral" },
};

export const subscriptionStatusDisplay: Record<
  SubscriptionStatus,
  StatusDisplay
> = {
  incomplete: { label: "Awaiting payment", tone: "attention" },
  incomplete_expired: { label: "Expired", tone: "neutral" },
  trialing: { label: "Trial", tone: "positive" },
  active: { label: "Active", tone: "positive" },
  past_due: { label: "Past due", tone: "negative" },
  canceled: { label: "Canceled", tone: "neutral" },
  unpaid: { label: "Unpaid", tone: "negative" },
  paused: { label: "Paused", tone: "neutral" },
};

export const invoiceStatusDisplay: Record<InvoiceStatus, StatusDisplay> = {
  open: { label: "Due", tone: "attention" },
  paid: { label: "Paid", tone: "positive" },
  uncollectible: { label: "Unpaid", tone: "negative" },
  void: { label: "Void", tone: "neutral" },
};

export const paymentRequestStatusDisplay: Record<
  PaymentRequestStatus,
  StatusDisplay
> = {
  open: { label: "Due", tone: "attention" },
  processing: { label: "Processing", tone: "neutral" },
  paid: { label: "Paid", tone: "positive" },
  canceled: { label: "Canceled", tone: "neutral" },
};

const workItemStatusTones: Record<WorkItemStatus, StatusTone> = {
  to_do: "neutral",
  in_progress: "neutral",
  // The brand has no amber, so a blocked item borrows the warning red.
  blocked: "negative",
  // Waiting on the client to look at it.
  in_review: "attention",
  done: "positive",
  wont_do: "muted",
};

// The client's own sheet uses the studio's labels, so they're shown as is.
export const workItemStatusDisplay = (
  status: WorkItemStatus,
): StatusDisplay => ({
  label: workItemStatusLabel(status),
  tone: workItemStatusTones[status],
});
