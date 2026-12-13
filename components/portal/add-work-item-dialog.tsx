"use client";

import type { ReactNode } from "react";
import { WorkItemDialog } from "@/components/work-items/work-item-dialog";
import {
  WorkItemForm,
  type SubmitWorkItem,
} from "@/components/work-items/work-item-form";

// The two ways in from the Changes & bugs tab. The form's Type field still
// lets the client pick content or other.
export type AddWorkItemKind = "feature" | "bug";

const dialogCopy: Record<
  AddWorkItemKind,
  { title: string; description: string }
> = {
  feature: {
    title: "Request a feature",
    description:
      "Something new or a change to how your project works. It goes to the end of your list, and you can add several in a row.",
  },
  bug: {
    title: "Report a bug",
    description:
      "Something that's broken or not working as it should. It goes to the end of your list, and you can add several in a row.",
  },
};

type AddWorkItemDialogProps = {
  kind: AddWorkItemKind;
  onAdd: SubmitWorkItem;
  // The control that opens the dialog.
  trigger: ReactNode;
};

export const AddWorkItemDialog = ({
  kind,
  onAdd,
  trigger,
}: AddWorkItemDialogProps) => (
  <WorkItemDialog trigger={trigger} {...dialogCopy[kind]}>
    <WorkItemForm onSubmit={onAdd} initialKind={kind} />
  </WorkItemDialog>
);
