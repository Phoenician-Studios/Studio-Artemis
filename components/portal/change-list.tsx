import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import { ChangeActions } from "@/components/portal/change-actions";
import { EmptyState } from "@/components/portal/empty-state";
import { WorkItemStatusBadge } from "@/components/portal/status-badge";
import { DownloadWorkItemsLink } from "@/components/work-items/download-work-items-link";
import type {
  ImportWorkItemRows,
  PreviewWorkItemImport,
} from "@/components/work-items/import-work-items-dialog";
import { WorkItemBillingBadge } from "@/components/work-items/work-item-billing-badge";
import { WorkItemList } from "@/components/work-items/work-item-list";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";
import { workItemBillingStatusLabel } from "@/lib/content/work-item-labels";
import { portalPaymentHref, routes } from "@/lib/routes";
import type { WorkItem } from "@/lib/types/models";
import type {
  WorkItemBillingState,
  WorkItemBillingStates,
} from "@/lib/work-items/billing-state";

type ChangeListProps = {
  items: readonly WorkItem[];
  // What each item is billed on; items without a state aren't billed.
  billingStates?: WorkItemBillingStates;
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

const noBillingStates: WorkItemBillingStates = new Map();

const BillingLink = ({
  item,
  billing,
}: {
  item: WorkItem;
  billing: WorkItemBillingState;
}) => (
  <WorkItemBillingBadge
    status={billing.status}
    href={portalPaymentHref(billing.paymentRequestId)}
    linkLabel={`${workItemBillingStatusLabel(billing.status)}: see the payment request for ${item.where}`}
  />
);

const ChangeStatus = ({
  item,
  billing,
}: {
  item: WorkItem;
  billing: WorkItemBillingState | undefined;
}) => (
  <div className="flex flex-col items-start gap-2">
    <WorkItemStatusBadge status={item.status} />
    {billing && <BillingLink item={item} billing={billing} />}
  </div>
);

/** The client's own changes, with ways to add one, import many or download. */
export const ChangeList = ({
  items,
  billingStates = noBillingStates,
  onAdd,
  onPreview,
  onImport,
}: ChangeListProps) => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center gap-3">
      <ChangeActions onAdd={onAdd} onPreview={onPreview} onImport={onImport} />
      {items.length > 0 && (
        <DownloadWorkItemsLink href={routes.portalWorkItemsCsv} />
      )}
    </div>
    <WorkItemList
      items={items}
      label="Your changes"
      renderStatus={(item) => (
        <ChangeStatus item={item} billing={billingStates.get(item.id)} />
      )}
      emptyState={<NoChanges />}
    />
  </div>
);
