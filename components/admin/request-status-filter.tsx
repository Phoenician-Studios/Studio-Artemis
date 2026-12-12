import { FilterLinks } from "@/components/admin/filter-links";
import { requestStatusOptions } from "@/lib/content/request-statuses";
import { adminRequestsHref } from "@/lib/routes";
import type { ProjectRequestStatus } from "@/lib/types/models";

type RequestStatusFilterProps = {
  // Undefined while every request is shown.
  current?: ProjectRequestStatus;
};

const filters = [
  { id: undefined, label: "All" },
  ...requestStatusOptions,
] as const;

export const RequestStatusFilter = ({ current }: RequestStatusFilterProps) => (
  <FilterLinks
    label="Filter by status"
    links={filters.map(({ id, label }) => ({
      label,
      href: adminRequestsHref(id),
      isCurrent: id === current,
    }))}
  />
);
