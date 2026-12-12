import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import { AddWorkItemDialog } from "@/components/portal/add-work-item-dialog";
import { EmptyState } from "@/components/portal/empty-state";
import { PortalPage } from "@/components/portal/portal-page";
import { DownloadWorkItemsLink } from "@/components/work-items/download-work-items-link";
import { ImportWorkItemsDialog } from "@/components/work-items/import-work-items-dialog";
import { WorkItemList } from "@/components/work-items/work-item-list";
import { requireUser } from "@/lib/auth/current-user";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getWorkItemService } from "@/lib/services/work-item-service";
import { addWorkItem, importWorkItems, previewWorkItemImport } from "./actions";

export const metadata = privatePageMetadata("Work items");

const NoWorkItems = () => (
  <EmptyState
    icon={ClipboardDocumentListIcon}
    title="No work items yet"
    description="Add a feature, a fix or a content change, and track it here as the studio works through your list."
  />
);

const PortalWorkItemsPage = async () => {
  const user = await requireUser(routes.portalWorkItems);
  const items = await getWorkItemService().listClientWorkItems(user.uid);

  return (
    <PortalPage
      title="Work items"
      description="Changes you've asked for on your site, in the order the studio works through them."
    >
      <div className="flex flex-wrap gap-3">
        <AddWorkItemDialog onAdd={addWorkItem} />
        <ImportWorkItemsDialog
          onPreview={previewWorkItemImport}
          onImport={importWorkItems}
        />
        {items.length > 0 && (
          <DownloadWorkItemsLink href={routes.portalWorkItemsCsv} />
        )}
      </div>
      <WorkItemList items={items} emptyState={<NoWorkItems />} />
    </PortalPage>
  );
};

export default PortalWorkItemsPage;
