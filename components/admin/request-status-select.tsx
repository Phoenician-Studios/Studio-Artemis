import { StatusSelect } from "@/components/admin/status-select";
import { requestStatusOptions } from "@/lib/content/request-statuses";
import type { ActionResult } from "@/lib/types/action-result";
import type { ProjectRequestStatus } from "@/lib/types/models";

type RequestStatusSelectProps = {
  status: ProjectRequestStatus;
  // A server action that saves the status and refreshes the page.
  onChange: (status: ProjectRequestStatus) => Promise<ActionResult>;
};

export const RequestStatusSelect = ({
  status,
  onChange,
}: RequestStatusSelectProps) => (
  <StatusSelect
    status={status}
    options={requestStatusOptions}
    onChange={onChange}
  />
);
