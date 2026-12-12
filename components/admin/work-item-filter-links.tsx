import { FilterLinks } from "@/components/admin/filter-links";
import { workItemStatusFilterOptions } from "@/lib/content/work-item-labels";
import { adminWorkItemsHref } from "@/lib/routes";
import type { WorkItemClient } from "@/lib/services/work-item-service";
import type { WorkItemFilters } from "@/lib/types/models";

type WorkItemFilterLinksProps = {
  current: WorkItemFilters;
  // Everyone with items, so the admin can narrow the list to one client.
  clients: readonly WorkItemClient[];
};

// Each filter keeps the other one, so status and client combine.
export const WorkItemFilterLinks = ({
  current,
  clients,
}: WorkItemFilterLinksProps) => (
  <div className="flex flex-col gap-3">
    <FilterLinks
      label="Filter by status"
      links={workItemStatusFilterOptions.map(({ id, label }) => ({
        label,
        href: adminWorkItemsHref({ ...current, status: id }),
        isCurrent: id === current.status,
      }))}
    />
    <FilterLinks
      label="Filter by client"
      links={[
        {
          label: "All clients",
          href: adminWorkItemsHref({ status: current.status }),
          isCurrent: current.client === undefined,
        },
        ...clients.map(({ uid, name }) => ({
          label: name,
          href: adminWorkItemsHref({ ...current, client: uid }),
          isCurrent: uid === current.client,
        })),
      ]}
    />
  </div>
);
