"use client";

import { PlusIcon } from "@heroicons/react/24/outline";
import { WorkItemDialog } from "@/components/work-items/work-item-dialog";
import {
  WorkItemForm,
  type SubmitWorkItem,
} from "@/components/work-items/work-item-form";
import { Button } from "@/components/ui/button";

type AddWorkItemDialogProps = { onAdd: SubmitWorkItem };

export const AddWorkItemDialog = ({ onAdd }: AddWorkItemDialogProps) => (
  <WorkItemDialog
    trigger={
      <Button className="self-start">
        <PlusIcon aria-hidden />
        Add a request
      </Button>
    }
    title="Add a request"
    description="A feature, a fix or a content change. It goes to the end of your list, and you can add several in a row."
  >
    <WorkItemForm onSubmit={onAdd} />
  </WorkItemDialog>
);
