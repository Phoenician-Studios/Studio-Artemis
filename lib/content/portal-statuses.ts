import type {
  InvoiceStatus,
  PaymentRequestStatus,
  PaymentStatus,
  ProjectRequestStatus,
  SubscriptionStatus,
} from "@/lib/types/models";

export type StatusTone = "positive" | "attention" | "neutral" | "negative";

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
