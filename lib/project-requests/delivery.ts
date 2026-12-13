import type { ProjectDeliveryStatus, ProjectRequest } from "@/lib/types/models";
import { defaultDeliveryStatus } from "@/lib/validation/project-request";

// Only a won project has work under way; before that the pipeline status is
// the whole story. Older won projects have nothing stored, so no migration.
export const deliveryStatusOf = ({
  status,
  deliveryStatus,
}: Pick<ProjectRequest, "status" | "deliveryStatus">):
  ProjectDeliveryStatus | undefined =>
  status === "won" ? (deliveryStatus ?? defaultDeliveryStatus) : undefined;
