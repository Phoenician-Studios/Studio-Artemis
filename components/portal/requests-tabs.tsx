import { TabLinks } from "@/components/navigation/tab-links";
import {
  portalRequestsHref,
  portalRequestsTabs,
  type PortalRequestsTab,
} from "@/lib/routes";

const tabLabels: Record<PortalRequestsTab, string> = {
  projects: "Projects",
  changes: "Changes & bugs",
};

type RequestsTabsProps = { current: PortalRequestsTab };

/** Switches the Requests page between project requests and changes. */
export const RequestsTabs = ({ current }: RequestsTabsProps) => (
  <TabLinks
    label="Request type"
    items={portalRequestsTabs.map((tab) => ({
      label: tabLabels[tab],
      href: portalRequestsHref(tab),
      current: tab === current,
    }))}
  />
);
