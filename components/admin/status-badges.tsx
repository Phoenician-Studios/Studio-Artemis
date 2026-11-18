import { Badge } from "@/components/ui/badge";
import {
  demoGrantStateLabel,
  demoRequestStatusLabel,
  type DemoGrantState,
} from "@/lib/content/demo-access";
import { callStatusLabel } from "@/lib/content/receptionist-demo";
import {
  paymentStatusLabel,
  requestStatusLabel,
} from "@/lib/content/request-statuses";
import type {
  DemoAccessRequestStatus,
  PaymentStatus,
  ProjectRequestStatus,
  ReceptionistCallStatus,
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
