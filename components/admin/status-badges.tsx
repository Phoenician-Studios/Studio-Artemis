import { Badge } from "@/components/ui/badge";
import { callStatusLabel } from "@/lib/content/receptionist-demo";
import {
  paymentStatusLabel,
  requestStatusLabel,
} from "@/lib/content/request-statuses";
import type {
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
