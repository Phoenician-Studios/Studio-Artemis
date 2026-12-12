import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import { EmptyState } from "@/components/portal/empty-state";
import { DownloadWorkItemsLink } from "@/components/work-items/download-work-items-link";
import {
  ImportWorkItemsDialog,
  type ImportWorkItemRows,
  type PreviewWorkItemImport,
} from "@/components/work-items/import-work-items-dialog";
import { WorkItemList } from "@/components/work-items/work-item-list";
import { routes } from "@/lib/routes";
import type { WorkItem } from "@/lib/types/models";

type ChangeListProps = {
  items: readonly WorkItem[];
  // Server actions for the sheet import.
  onPreview: PreviewWorkItemImport;
  onImport: ImportWorkItemRows;
};

const NoChanges = () => (
  <EmptyState
    icon={ClipboardDocumentListIcon}
    title="No changes requested yet"
    description="Ask for a feature, a fix or a content change, and track it here as the studio works through your list."
  />
);

/** The client's own changes, with the sheet import and CSV download. */
export const ChangeList = ({ items, onPreview, onImport }: ChangeListProps) => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-wrap gap-3">
      <ImportWorkItemsDialog onPreview={onPreview} onImport={onImport} />
      {items.length > 0 && (
        <DownloadWorkItemsLink href={routes.portalWorkItemsCsv} />
      )}
    </div>
    <WorkItemList
      items={items}
      label="Your changes"
      emptyState={<NoChanges />}
    />
  </div>
);
