"use client";

import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { WorkItemDialog } from "@/components/work-items/work-item-dialog";
import {
  WorkItemForm,
  type SubmitWorkItem,
} from "@/components/work-items/work-item-form";
import { Button } from "@/components/ui/button";
import type { WorkItem } from "@/lib/types/models";

type EditWorkItemDialogProps = {
  item: WorkItem;
  // A server action bound to the item that saves the form.
  onSave: SubmitWorkItem;
};

export const EditWorkItemDialog = ({
  item,
  onSave,
}: EditWorkItemDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <WorkItemDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Edit ${item.where}`}
          title="Edit"
        >
          <PencilSquareIcon aria-hidden />
        </Button>
      }
      title="Edit work item"
      description="The client sees your changes in their portal as soon as you save."
    >
      <WorkItemForm
        variant="edit"
        item={item}
        onSubmit={onSave}
        onSaved={() => setIsOpen(false)}
      />
    </WorkItemDialog>
  );
};
