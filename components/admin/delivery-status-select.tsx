import { StatusSelect } from "@/components/admin/status-select";
import { deliveryStatusOptions } from "@/lib/content/project-delivery";
import type { ActionResult } from "@/lib/types/action-result";
import type { ProjectDeliveryStatus } from "@/lib/types/models";

type DeliveryStatusSelectProps = {
  status: ProjectDeliveryStatus;
  // A server action that saves the status and refreshes the page.
  onChange: (status: ProjectDeliveryStatus) => Promise<ActionResult>;
};

/** Where a won project's work stands, which its client sees. */
export const DeliveryStatusSelect = ({
  status,
  onChange,
}: DeliveryStatusSelectProps) => (
  <StatusSelect
    status={status}
    options={deliveryStatusOptions}
    label="Delivery status"
    onChange={onChange}
  />
);
