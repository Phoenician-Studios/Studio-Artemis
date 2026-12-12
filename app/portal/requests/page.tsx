import { ChangeList } from "@/components/portal/change-list";
import { PortalPage } from "@/components/portal/portal-page";
import { RequestActions } from "@/components/portal/request-actions";
import { RequestList } from "@/components/portal/request-list";
import { RequestsTabs } from "@/components/portal/requests-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { portalRequestsHref, type PortalRequestsTab } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import { getWorkItemService } from "@/lib/services/work-item-service";
import { parsePortalRequestsTab } from "@/lib/validation/portal-requests";
import { addWorkItem, importWorkItems, previewWorkItemImport } from "./actions";

export const metadata = privatePageMetadata("Requests");

// Only the open tab's list is read.
const renderTab = async (tab: PortalRequestsTab, uid: string) => {
  if (tab === "changes") {
    const items = await getWorkItemService().listClientWorkItems(uid);
    return (
      <ChangeList
        items={items}
        onPreview={previewWorkItemImport}
        onImport={importWorkItems}
      />
    );
  }
  const requests = await getClientPortalService().listRequests(uid);
  return <RequestList requests={requests} />;
};

const PortalRequestsPage = async ({
  searchParams,
}: PageProps<"/portal/requests">) => {
  const tab = parsePortalRequestsTab((await searchParams).tab);
  const user = await requireUser(portalRequestsHref(tab));
  const tabContent = await renderTab(tab, user.uid);

  return (
    <PortalPage
      title="Requests"
      description="Start a new project or ask for changes to one you have."
    >
      <RequestActions onAddWorkItem={addWorkItem} />
      <div className="flex flex-col gap-6">
        <RequestsTabs current={tab} />
        {tabContent}
      </div>
    </PortalPage>
  );
};

export default PortalRequestsPage;
