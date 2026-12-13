import { TrashIcon } from "@heroicons/react/24/outline";
import { AdminActionButton } from "@/components/admin/admin-action-button";
import { EditWorkItemDialog } from "@/components/admin/edit-work-item-dialog";
import { StatusSelect } from "@/components/admin/status-select";
import { Checkbox } from "@/components/ui/checkbox";
import { WorkItemBillingBadge } from "@/components/work-items/work-item-billing-badge";
import type { WorkItemFormValues } from "@/components/work-items/work-item-form";
import { WorkItemList } from "@/components/work-items/work-item-list";
import { workItemDeletionBlockedReasons } from "@/lib/content/deletion-blocked";
import { workItemStatusOptions } from "@/lib/content/work-item-labels";
import type { ActionResult } from "@/lib/types/action-result";
import type { WorkItem, WorkItemStatus } from "@/lib/types/models";
import type { WorkItemBillingStates } from "@/lib/work-items/billing-state";

// The admin's server actions; the table binds each to its item.
export type WorkItemActions = {
  updateWorkItemStatus: (
    itemId: string,
    status: WorkItemStatus,
  ) => Promise<ActionResult>;
  updateWorkItem: (
    itemId: string,
    values: WorkItemFormValues,
  ) => Promise<ActionResult>;
  deleteWorkItem: (itemId: string) => Promise<ActionResult>;
};

// Which items the admin picked to bill. Items already billed can't be picked.
export type WorkItemSelection = {
  isSelected: (itemId: string) => boolean;
  // False once a payment request couldn't take another item.
  canSelectMore: boolean;
  onSelectedChange: (itemId: string, selected: boolean) => void;
};

type AdminWorkItemsTableProps = {
  items: readonly WorkItem[];
  // Names the list for screen readers, like "Work items for Ada".
  label: string;
  emptyMessage: string;
  actions: WorkItemActions;
  // What each item is billed on; items without a state aren't billed.
  billingStates?: WorkItemBillingStates;
  selection?: WorkItemSelection;
};

const noBillingStates: WorkItemBillingStates = new Map();

const SelectToBill = ({
  item,
  selection,
}: {
  item: WorkItem;
  selection: WorkItemSelection;
}) => {
  const selected = selection.isSelected(item.id);
  return (
    <Checkbox
      aria-label={`Select ${item.where} to bill`}
      className="mt-0.5"
      checked={selected}
      disabled={!selected && !selection.canSelectMore}
      onCheckedChange={(checked) =>
        selection.onSelectedChange(item.id, checked === true)
      }
    />
  );
};

/** A client's work items in the sheet's columns, with the admin's controls. */
export const AdminWorkItemsTable = ({
  items,
  label,
  emptyMessage,
  actions,
  billingStates = noBillingStates,
  selection,
}: AdminWorkItemsTableProps) => (
  <WorkItemList
    items={items}
    label={label}
    emptyState={<p className="text-muted-foreground">{emptyMessage}</p>}
    renderStatus={(item) => {
      const billing = billingStates.get(item.id);
      return (
        <div className="flex flex-col gap-2">
          <StatusSelect
            status={item.status}
            options={workItemStatusOptions}
            label={`Status of ${item.where}`}
            hideLabel
            className="w-full"
            onChange={actions.updateWorkItemStatus.bind(null, item.id)}
          />
          {billing && (
            <span className="self-start">
              <WorkItemBillingBadge status={billing.status} />
            </span>
          )}
        </div>
      );
    }}
    renderSelect={
      selection &&
      ((item) =>
        billingStates.has(item.id) ? null : (
          <SelectToBill item={item} selection={selection} />
        ))
    }
    renderActions={(item) => {
      const billing = billingStates.get(item.id);
      return (
        <div className="flex flex-wrap gap-2">
          <EditWorkItemDialog
            item={item}
            onSave={actions.updateWorkItem.bind(null, item.id)}
          />
          <AdminActionButton
            label="Delete"
            icon={<TrashIcon aria-hidden />}
            pendingLabel="Deleting…"
            aria-label={`Delete ${item.where}`}
            size="icon-sm"
            confirm={{
              title: "Delete this work item?",
              description: `"${item.where}" comes off the client's list, and they no longer see it in their portal. This can't be undone.`,
              confirmLabel: "Delete item",
            }}
            disabledReason={
              billing && workItemDeletionBlockedReasons[billing.status]
            }
            onAction={actions.deleteWorkItem.bind(null, item.id)}
          />
        </div>
      );
    }}
  />
);
