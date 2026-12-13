import {
  projectTitle,
  type ProjectOption,
} from "@/lib/content/project-request-options";
import { formatDate } from "@/lib/format/date";
import type { ProjectRequest, SubscriptionRequest } from "@/lib/types/models";
import {
  noProjectLink,
  paymentRequestSettlements,
  planRequestSettlements,
} from "@/lib/validation/billing";

// Shown on the locked plan form and when the server refuses the move.
export const stripePlanProjectLockedMessage =
  "This plan is billed through Stripe, so its project can't change.";

type PaymentRequestSettlement = (typeof paymentRequestSettlements)[number];
type PlanRequestSettlement = (typeof planRequestSettlements)[number];

// How the admin's request and plan forms name each way a request settles.
const paymentRequestSettlementLabels: Record<PaymentRequestSettlement, string> =
  {
    open: "Client pays in the portal",
    paid: "Already paid outside Stripe",
  };

const planRequestSettlementLabels: Record<PlanRequestSettlement, string> = {
  open: "Client starts it in the portal",
  paid: "Active, paid outside Stripe",
  canceled: "Ended, paid outside Stripe",
};

export const paymentRequestSettlementOptions: readonly ProjectOption<PaymentRequestSettlement>[] =
  paymentRequestSettlements.map((id) => ({
    id,
    label: paymentRequestSettlementLabels[id],
  }));

export const planRequestSettlementOptions: readonly ProjectOption<PlanRequestSettlement>[] =
  planRequestSettlements.map((id) => ({
    id,
    label: planRequestSettlementLabels[id],
  }));

// The form's one date is when the request was made, or for a settled one
// when it was paid or the plan started.
export const paymentRequestDateLabels: Record<
  PaymentRequestSettlement,
  string
> = { open: "Requested on", paid: "Paid on" };

export const planRequestDateLabels: Record<PlanRequestSettlement, string> = {
  open: "Requested on",
  paid: "Started on",
  canceled: "Started on",
};

// A plan the studio recorded never ran through Stripe, so it reads as
// running or ended rather than as a paid request.
export const recordedPlanStatusLabel = ({
  status,
}: Pick<SubscriptionRequest, "status">) =>
  status === "canceled" ? "Ended" : "Active";

// The projects a request can link to: none, or one of its client's own.
export const projectLinkOptions = (
  projects: readonly ProjectRequest[],
): ProjectOption<string>[] => [
  { id: noProjectLink, label: "No project" },
  ...projects.map((project) => ({
    id: project.id,
    label: `${projectTitle(project)}, ${formatDate(project.createdAt)}`,
  })),
];
