import type { ProjectOption } from "@/lib/content/project-request-options";
import type {
  PaymentRequestStatus,
  PaymentStatus,
  ProjectRequestStatus,
  SubscriptionRequestStatus,
} from "@/lib/types/models";
import { projectRequestStatuses } from "@/lib/validation/project-request";

const requestStatusLabels: Record<ProjectRequestStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
};

// In pipeline order, which is also the order filters and pickers show.
export const requestStatusOptions: readonly ProjectOption<ProjectRequestStatus>[] =
  projectRequestStatuses.map((id) => ({ id, label: requestStatusLabels[id] }));

export const requestStatusLabel = (status: ProjectRequestStatus) =>
  requestStatusLabels[status];

const paymentStatusLabels: Record<PaymentStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};

export const paymentStatusLabel = (status: PaymentStatus) =>
  paymentStatusLabels[status];

const paymentRequestStatusLabels: Record<PaymentRequestStatus, string> = {
  open: "Awaiting payment",
  processing: "Processing",
  paid: "Paid",
  canceled: "Canceled",
};

export const paymentRequestStatusLabel = (status: PaymentRequestStatus) =>
  paymentRequestStatusLabels[status];

// "Paid" once the plan's first payment cleared and the subscription runs.
const subscriptionRequestStatusLabels: Record<
  SubscriptionRequestStatus,
  string
> = {
  open: "Pending",
  processing: "Processing",
  paid: "Paid",
  canceled: "Canceled",
};

export const subscriptionRequestStatusLabel = (
  status: SubscriptionRequestStatus,
) => subscriptionRequestStatusLabels[status];
