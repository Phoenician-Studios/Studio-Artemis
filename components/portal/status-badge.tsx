import { Badge } from "@/components/ui/badge";
import {
  invoiceStatusDisplay,
  paymentRequestStatusDisplay,
  paymentStatusDisplay,
  requestStatusDisplay,
  subscriptionStatusDisplay,
  type StatusDisplay,
  type StatusTone,
} from "@/lib/content/portal-statuses";
import type {
  InvoiceStatus,
  PaymentRequestStatus,
  PaymentStatus,
  ProjectRequestStatus,
  SubscriptionStatus,
} from "@/lib/types/models";

const badgeVariantByTone = {
  positive: "default",
  attention: "outline",
  neutral: "secondary",
  negative: "destructive",
} as const satisfies Record<StatusTone, string>;

const StatusBadge = ({ label, tone }: StatusDisplay) => (
  <Badge variant={badgeVariantByTone[tone]} data-tone={tone}>
    {label}
  </Badge>
);

export const RequestStatusBadge = ({
  status,
}: {
  status: ProjectRequestStatus;
}) => <StatusBadge {...requestStatusDisplay[status]} />;

export const PaymentStatusBadge = ({ status }: { status: PaymentStatus }) => (
  <StatusBadge {...paymentStatusDisplay[status]} />
);

export const PlanStatusBadge = ({ status }: { status: SubscriptionStatus }) => (
  <StatusBadge {...subscriptionStatusDisplay[status]} />
);

export const InvoiceStatusBadge = ({ status }: { status: InvoiceStatus }) => (
  <StatusBadge {...invoiceStatusDisplay[status]} />
);

export const PaymentRequestStatusBadge = ({
  status,
}: {
  status: PaymentRequestStatus;
}) => <StatusBadge {...paymentRequestStatusDisplay[status]} />;
