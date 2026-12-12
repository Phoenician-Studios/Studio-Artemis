"use client";

import { PlusIcon } from "@heroicons/react/24/outline";
import { WorkItemDialog } from "@/components/work-items/work-item-dialog";
import {
  WorkItemForm,
  type SubmitWorkItem,
} from "@/components/work-items/work-item-form";
import { Button } from "@/components/ui/button";

type AddClientWorkItemDialogProps = {
  clientName: string;
  // A server action bound to the client, adding to the end of their list.
  onAdd: SubmitWorkItem;
};

export const AddClientWorkItemDialog = ({
  clientName,
  onAdd,
}: AddClientWorkItemDialogProps) => (
  <WorkItemDialog
    trigger={
      <Button>
        <PlusIcon aria-hidden />
        Add item
      </Button>
    }
    title="Add a work item"
    description={`It goes to the end of ${clientName}'s list, and they see it in their portal right away. You can add several in a row.`}
  >
    <WorkItemForm variant="admin" onSubmit={onAdd} />
  </WorkItemDialog>
);
