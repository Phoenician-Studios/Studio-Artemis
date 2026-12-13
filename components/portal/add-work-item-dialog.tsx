"use client";

import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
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
  { title: string; description: string; bulkPrompt: string }
> = {
  feature: {
    title: "Request a feature",
    description:
      "Something new or a change to how your project works. It goes to the end of your list, and you can add several in a row.",
    bulkPrompt: "Have a list of features?",
  },
  bug: {
    title: "Report a bug",
    description:
      "Something that's broken or not working as it should. It goes to the end of your list, and you can add several in a row.",
    bulkPrompt: "Have a list of bugs?",
  },
};

type BulkUploadOptionProps = { prompt: string; onBulkUpload: () => void };

const BulkUploadOption = ({ prompt, onBulkUpload }: BulkUploadOptionProps) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/40 px-4 py-3">
    <p className="text-sm text-muted-foreground">{prompt}</p>
    <Button type="button" variant="outline" size="sm" onClick={onBulkUpload}>
      <ArrowUpTrayIcon aria-hidden />
      Bulk upload from a sheet
    </Button>
  </div>
);

type AddWorkItemDialogProps = {
  kind: AddWorkItemKind;
  onAdd: SubmitWorkItem;
  // The control that opens the dialog.
  trigger: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  // Switches to the sheet import; the option shows only when this is set.
  onBulkUpload?: () => void;
};

export const AddWorkItemDialog = ({
  kind,
  onAdd,
  trigger,
  open,
  onOpenChange,
  onBulkUpload,
}: AddWorkItemDialogProps) => {
  const { bulkPrompt, ...copy } = dialogCopy[kind];
  return (
    <WorkItemDialog
      trigger={trigger}
      open={open}
      onOpenChange={onOpenChange}
      {...copy}
    >
      <div className="flex flex-col gap-6">
        {onBulkUpload && (
          <BulkUploadOption prompt={bulkPrompt} onBulkUpload={onBulkUpload} />
        )}
        <WorkItemForm onSubmit={onAdd} initialKind={kind} />
      </div>
    </WorkItemDialog>
  );
};
