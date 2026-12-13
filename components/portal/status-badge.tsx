import type { ComponentProps } from "react";
import { Badge } from "@/components/ui/badge";
import {
  invoiceStatusDisplay,
  paymentRequestStatusDisplay,
  paymentStatusDisplay,
  projectStatusDisplay,
  subscriptionStatusDisplay,
  type StatusDisplay,
  type StatusTone,
  workItemStatusDisplay,
} from "@/lib/content/portal-statuses";
import type {
  InvoiceStatus,
  PaymentRequestStatus,
  PaymentStatus,
  ProjectRequest,
  SubscriptionStatus,
  WorkItemStatus,
} from "@/lib/types/models";

type BadgeStyle = Pick<ComponentProps<typeof Badge>, "variant" | "className">;

const badgeStyleByTone = {
  positive: { variant: "default" },
  attention: { variant: "outline" },
  neutral: { variant: "secondary" },
  negative: { variant: "destructive" },
  muted: {
    variant: "outline",
    className: "border-dashed text-muted-foreground",
  },
} as const satisfies Record<StatusTone, BadgeStyle>;

const StatusBadge = ({ label, tone }: StatusDisplay) => (
  <Badge {...badgeStyleByTone[tone]} data-tone={tone}>
    {label}
  </Badge>
);

// The pipeline status until the project is won, then where its work stands.
export const ProjectStatusBadge = ({
  project,
}: {
  project: Pick<ProjectRequest, "status" | "deliveryStatus">;
}) => <StatusBadge {...projectStatusDisplay(project)} />;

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

export const WorkItemStatusBadge = ({ status }: { status: WorkItemStatus }) => (
  <StatusBadge {...workItemStatusDisplay(status)} />
);
