import {
  BugAntIcon,
  ClipboardDocumentListIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { AddWorkItemDialog } from "@/components/portal/add-work-item-dialog";
import { EmptyState } from "@/components/portal/empty-state";
import { Button } from "@/components/ui/button";
import { DownloadWorkItemsLink } from "@/components/work-items/download-work-items-link";
import {
  ImportWorkItemsDialog,
  type ImportWorkItemRows,
  type PreviewWorkItemImport,
} from "@/components/work-items/import-work-items-dialog";
import { WorkItemList } from "@/components/work-items/work-item-list";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";
import { routes } from "@/lib/routes";
import type { WorkItem } from "@/lib/types/models";

type ChangeListProps = {
  items: readonly WorkItem[];
  // Server actions for adding one item and for the sheet import.
  onAdd: SubmitWorkItem;
  onPreview: PreviewWorkItemImport;
  onImport: ImportWorkItemRows;
};

const NoChanges = () => (
  <EmptyState
    icon={ClipboardDocumentListIcon}
    title="No changes requested yet"
    description="Request a feature or report a bug, and track it here as the studio works through your list."
  />
);

/** The client's own changes, with ways to add one, import many or download. */
export const ChangeList = ({
  items,
  onAdd,
  onPreview,
  onImport,
}: ChangeListProps) => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center gap-3">
      <AddWorkItemDialog
        kind="feature"
        onAdd={onAdd}
        trigger={
          <Button>
            <SparklesIcon aria-hidden />
            Request a feature
          </Button>
        }
      />
      <AddWorkItemDialog
        kind="bug"
        onAdd={onAdd}
        trigger={
          <Button>
            <BugAntIcon aria-hidden />
            Report a bug
          </Button>
        }
      />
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
