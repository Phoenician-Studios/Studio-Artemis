import { Badge } from "@/components/ui/badge";
import {
  demoGrantStateLabel,
  demoRequestStatusLabel,
  type DemoGrantState,
} from "@/lib/content/demo-access";
import { subscriptionStatusDisplay } from "@/lib/content/portal-statuses";
import { callStatusLabel } from "@/lib/content/receptionist-demo";
import { workItemBillingStatusLabel } from "@/lib/content/work-item-labels";
import {
  paymentRequestStatusLabel,
  paymentStatusLabel,
  requestStatusLabel,
  subscriptionRequestStatusLabel,
} from "@/lib/content/request-statuses";
import type {
  DemoAccessRequestStatus,
  PaymentRequestStatus,
  PaymentStatus,
  ProjectRequestStatus,
  ReceptionistCallStatus,
  SubscriptionRequestStatus,
  SubscriptionStatus,
} from "@/lib/types/models";
import type { WorkItemBillingStatus } from "@/lib/work-items/billing-state";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

// Mint marks what needs the owner's attention or money that arrived.
const requestStatusVariants: Record<ProjectRequestStatus, BadgeVariant> = {
  new: "default",
  contacted: "secondary",
  quoted: "secondary",
  won: "outline",
  lost: "outline",
};

const paymentStatusVariants: Record<PaymentStatus, BadgeVariant> = {
  pending: "secondary",
  paid: "default",
  failed: "destructive",
  refunded: "outline",
};

export const RequestStatusBadge = ({
  status,
}: {
  status: ProjectRequestStatus;
}) => (
  <Badge variant={requestStatusVariants[status]}>
    {requestStatusLabel(status)}
  </Badge>
);

export const PaymentStatusBadge = ({ status }: { status: PaymentStatus }) => (
  <Badge variant={paymentStatusVariants[status]}>
    {paymentStatusLabel(status)}
  </Badge>
);

const paymentRequestStatusVariants: Record<PaymentRequestStatus, BadgeVariant> =
  {
    open: "secondary",
    processing: "secondary",
    paid: "default",
    canceled: "outline",
  };

export const PaymentRequestStatusBadge = ({
  status,
}: {
  status: PaymentRequestStatus;
}) => (
  <Badge variant={paymentRequestStatusVariants[status]}>
    {paymentRequestStatusLabel(status)}
  </Badge>
);

// Same lifecycle as a payment request, so the same colors.
export const SubscriptionRequestStatusBadge = ({
  status,
}: {
  status: SubscriptionRequestStatus;
}) => (
  <Badge variant={paymentRequestStatusVariants[status]}>
    {subscriptionRequestStatusLabel(status)}
  </Badge>
);

const workItemBillingVariants: Record<WorkItemBillingStatus, BadgeVariant> = {
  billed: "secondary",
  paid: "default",
};

// Whether a work item is on a request awaiting payment, or paid for.
export const WorkItemBillingBadge = ({
  status,
}: {
  status: WorkItemBillingStatus;
}) => (
  <Badge variant={workItemBillingVariants[status]}>
    {workItemBillingStatusLabel(status)}
  </Badge>
);

const callStatusVariants: Record<ReceptionistCallStatus, BadgeVariant> = {
  active: "default",
  ended: "outline",
};

export const CallStatusBadge = ({
  status,
}: {
  status: ReceptionistCallStatus;
}) => (
  <Badge variant={callStatusVariants[status]}>{callStatusLabel(status)}</Badge>
);

const demoRequestStatusVariants: Record<DemoAccessRequestStatus, BadgeVariant> =
  {
    pending: "default",
    granted: "secondary",
    declined: "outline",
  };

export const DemoRequestStatusBadge = ({
  status,
}: {
  status: DemoAccessRequestStatus;
}) => (
  <Badge variant={demoRequestStatusVariants[status]}>
    {demoRequestStatusLabel(status)}
  </Badge>
);

const demoGrantStateVariants: Record<DemoGrantState, BadgeVariant> = {
  active: "default",
  expired: "outline",
  revoked: "outline",
};

export const DemoGrantStateBadge = ({ state }: { state: DemoGrantState }) => (
  <Badge variant={demoGrantStateVariants[state]}>
    {demoGrantStateLabel(state)}
  </Badge>
);

// Mint for a plan that is billing; red for one Stripe can't collect.
const planStatusVariants: Record<SubscriptionStatus, BadgeVariant> = {
  incomplete: "secondary",
  incomplete_expired: "outline",
  trialing: "default",
  active: "default",
  past_due: "destructive",
  canceled: "outline",
  unpaid: "destructive",
  paused: "outline",
};

export const PlanStatusBadge = ({ status }: { status: SubscriptionStatus }) => (
  <Badge variant={planStatusVariants[status]}>
    {subscriptionStatusDisplay[status].label}
  </Badge>
);
