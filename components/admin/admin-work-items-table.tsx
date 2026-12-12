import { TrashIcon } from "@heroicons/react/24/outline";
import { AdminActionButton } from "@/components/admin/admin-action-button";
import { EditWorkItemDialog } from "@/components/admin/edit-work-item-dialog";
import { StatusSelect } from "@/components/admin/status-select";
import type { WorkItemFormValues } from "@/components/work-items/work-item-form";
import { WorkItemList } from "@/components/work-items/work-item-list";
import { workItemStatusOptions } from "@/lib/content/work-item-labels";
import type { ActionResult } from "@/lib/types/action-result";
import type { WorkItem, WorkItemStatus } from "@/lib/types/models";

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

type AdminWorkItemsTableProps = {
  items: readonly WorkItem[];
  // Names the list for screen readers, like "Work items for Ada".
  label: string;
  emptyMessage: string;
  actions: WorkItemActions;
};

/** A client's work items in the sheet's columns, with the admin's controls. */
export const AdminWorkItemsTable = ({
  items,
  label,
  emptyMessage,
  actions,
}: AdminWorkItemsTableProps) => (
  <WorkItemList
    items={items}
    label={label}
    emptyState={<p className="text-muted-foreground">{emptyMessage}</p>}
    renderStatus={(item) => (
      <StatusSelect
        status={item.status}
        options={workItemStatusOptions}
        label={`Status of ${item.where}`}
        hideLabel
        className="w-full"
        onChange={actions.updateWorkItemStatus.bind(null, item.id)}
      />
    )}
    renderActions={(item) => (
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
          onAction={actions.deleteWorkItem.bind(null, item.id)}
        />
      </div>
    )}
  />
);
