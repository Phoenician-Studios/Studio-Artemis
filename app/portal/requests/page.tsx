import { RequestsTabs } from "@/components/navigation/requests-tabs";
import { ChangeList } from "@/components/portal/change-list";
import { PortalPage } from "@/components/portal/portal-page";
import { ProjectList } from "@/components/portal/project-list";
import { RequestActions } from "@/components/portal/request-actions";
import { requireUser } from "@/lib/auth/current-user";
import { portalRequestsHref, type RequestsTab } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import { getWorkItemService } from "@/lib/services/work-item-service";
import { parseRequestsTab } from "@/lib/validation/requests-tab";
import { addWorkItem, importWorkItems, previewWorkItemImport } from "./actions";

export const metadata = privatePageMetadata("Requests");

// Only the open tab's list is read.
const renderTab = async (tab: RequestsTab, uid: string) => {
  if (tab === "changes") {
    const workItemService = getWorkItemService();
    const [items, billingStates] = await Promise.all([
      workItemService.listClientWorkItems(uid),
      workItemService.listWorkItemBillingStates(uid),
    ]);
    return (
      <ChangeList
        items={items}
        billingStates={billingStates}
        onAdd={addWorkItem}
        onPreview={previewWorkItemImport}
        onImport={importWorkItems}
      />
    );
  }
  const requests = await getClientPortalService().listRequests(uid);
  return <ProjectList requests={requests} />;
};

const PortalRequestsPage = async ({
  searchParams,
}: PageProps<"/portal/requests">) => {
  const tab = parseRequestsTab((await searchParams).tab);
  const user = await requireUser(portalRequestsHref(tab));
  const tabContent = await renderTab(tab, user.uid);

  return (
    <PortalPage
      title="Requests"
      description="Start a new project or ask for changes to one you have."
    >
      <RequestActions current={tab} />
      <div className="flex flex-col gap-6">
        <RequestsTabs current={tab} hrefFor={portalRequestsHref} />
        {tabContent}
      </div>
    </PortalPage>
  );
};

export default PortalRequestsPage;
