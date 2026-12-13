import { Badge } from "@/components/ui/badge";
import {
  demoGrantStateLabel,
  demoRequestStatusLabel,
  type DemoGrantState,
} from "@/lib/content/demo-access";
import { subscriptionStatusDisplay } from "@/lib/content/portal-statuses";
import { deliveryStatusLabel } from "@/lib/content/project-delivery";
import { deliveryStatusOf } from "@/lib/project-requests/delivery";
import { callStatusLabel } from "@/lib/content/receptionist-demo";
import { recordedPlanStatusLabel } from "@/lib/content/request-history";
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
  ProjectDeliveryStatus,
  ProjectRequest,
  ProjectRequestStatus,
  ReceptionistCallStatus,
  SubscriptionRequest,
  SubscriptionStatus,
} from "@/lib/types/models";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

// Mint marks what needs the owner's attention or money that arrived.
const requestStatusVariants: Record<ProjectRequestStatus, BadgeVariant> = {
  new: "default",
  contacted: "secondary",
  quoted: "secondary",
  won: "outline",
  lost: "outline",
};

// Work still to do stands out; finished or paused work recedes.
const deliveryStatusVariants: Record<ProjectDeliveryStatus, BadgeVariant> = {
  not_started: "secondary",
  in_progress: "secondary",
  in_review: "default",
  on_hold: "outline",
  completed: "outline",
};

export const DeliveryStatusBadge = ({
  status,
}: {
  status: ProjectDeliveryStatus;
}) => (
  <Badge variant={deliveryStatusVariants[status]}>
    {deliveryStatusLabel(status)}
  </Badge>
);

// A won project also shows where its work stands.
export const ProjectStatusBadges = ({
  project,
}: {
  project: Pick<ProjectRequest, "status" | "deliveryStatus">;
}) => {
  const deliveryStatus = deliveryStatusOf(project);
  return (
    <div className="flex flex-wrap gap-1">
      <RequestStatusBadge status={project.status} />
      {deliveryStatus && <DeliveryStatusBadge status={deliveryStatus} />}
    </div>
  );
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

// Same lifecycle as a payment request, so the same colors. A plan the studio
// recorded reads as active or ended, since no payment request was paid.
export const SubscriptionRequestStatusBadge = ({
  status,
  source,
}: Pick<SubscriptionRequest, "status" | "source">) => (
  <Badge variant={paymentRequestStatusVariants[status]}>
    {source === "manual"
      ? recordedPlanStatusLabel({ status })
      : subscriptionRequestStatusLabel(status)}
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
