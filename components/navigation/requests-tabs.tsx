import { TabLinks } from "@/components/navigation/tab-links";
import { requestsTabs, type RequestsTab } from "@/lib/routes";

const tabLabels: Record<RequestsTab, string> = {
  projects: "Projects",
  changes: "Changes & bugs",
};

type RequestsTabsProps = {
  current: RequestsTab;
  // The client and admin Requests pages share the tabs but not the URL.
  hrefFor: (tab: RequestsTab) => string;
};

export const RequestsTabs = ({ current, hrefFor }: RequestsTabsProps) => (
  <TabLinks
    label="Request type"
    items={requestsTabs.map((tab) => ({
      label: tabLabels[tab],
      href: hrefFor(tab),
      current: tab === current,
    }))}
  />
);
