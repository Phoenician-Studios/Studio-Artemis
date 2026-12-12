"use client";

import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type WorkItemDialogProps = {
  // The button that opens the dialog.
  trigger: ReactNode;
  title: string;
  description: string;
  // Set both to close the dialog from inside, such as after a save.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  // The work item form.
  children: ReactNode;
};

/** The dialog around a work item form, for adding or editing an item. */
export const WorkItemDialog = ({
  trigger,
  title,
  description,
  open,
  onOpenChange,
  children,
}: WorkItemDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="font-heading text-xl">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  </Dialog>
);
