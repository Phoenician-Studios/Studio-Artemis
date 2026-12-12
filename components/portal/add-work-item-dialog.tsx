"use client";

import type { ReactNode } from "react";
import { WorkItemDialog } from "@/components/work-items/work-item-dialog";
import {
  WorkItemForm,
  type SubmitWorkItem,
} from "@/components/work-items/work-item-form";

type AddWorkItemDialogProps = {
  onAdd: SubmitWorkItem;
  // The control that opens the dialog.
  trigger: ReactNode;
};

export const AddWorkItemDialog = ({
  onAdd,
  trigger,
}: AddWorkItemDialogProps) => (
  <WorkItemDialog
    trigger={trigger}
    title="Request a change"
    description="A feature, a fix or a content change. It goes to the end of your list, and you can add several in a row."
  >
    <WorkItemForm onSubmit={onAdd} />
  </WorkItemDialog>
);
