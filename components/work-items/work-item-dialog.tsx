"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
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
  // Room for a table of items, such as an import preview.
  wide?: boolean;
  // The work item form.
  children: ReactNode;
};

/** The dialog around a work item form, for adding, editing or importing. */
export const WorkItemDialog = ({
  trigger,
  title,
  description,
  open,
  onOpenChange,
  wide = false,
  children,
}: WorkItemDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent
      className={cn(
        "max-h-[90vh] overflow-y-auto",
        wide ? "sm:max-w-5xl" : "sm:max-w-xl",
      )}
    >
      <DialogHeader>
        <DialogTitle className="font-heading text-xl">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  </Dialog>
);
