import { TabLinks } from "@/components/navigation/tab-links";
import {
  adminRequestsTabHref,
  adminRequestsTabs,
  type AdminRequestsTab,
} from "@/lib/routes";

const tabLabels: Record<AdminRequestsTab, string> = {
  projects: "Projects",
  changes: "Changes & bugs",
};

type AdminRequestsTabsProps = { current: AdminRequestsTab };

/** Switches the admin home between project requests and clients' changes. */
export const AdminRequestsTabs = ({ current }: AdminRequestsTabsProps) => (
  <TabLinks
    label="Request type"
    items={adminRequestsTabs.map((tab) => ({
      label: tabLabels[tab],
      href: adminRequestsTabHref(tab),
      current: tab === current,
    }))}
  />
);
