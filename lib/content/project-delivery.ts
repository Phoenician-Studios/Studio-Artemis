import type { ProjectOption } from "@/lib/content/project-request-options";
import type { ProjectDeliveryStatus } from "@/lib/types/models";
import { projectDeliveryStatuses } from "@/lib/validation/project-request";

// Admins and clients read the same words for where the work stands.
const deliveryStatusLabels: Record<ProjectDeliveryStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  in_review: "In review",
  on_hold: "On hold",
  completed: "Completed",
};

export const deliveryStatusOptions: readonly ProjectOption<ProjectDeliveryStatus>[] =
  projectDeliveryStatuses.map((id) => ({
    id,
    label: deliveryStatusLabels[id],
  }));

export const deliveryStatusLabel = (status: ProjectDeliveryStatus) =>
  deliveryStatusLabels[status];
