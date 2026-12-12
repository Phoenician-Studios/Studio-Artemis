"use client";

import { PlusIcon } from "@heroicons/react/24/outline";
import {
  WorkItemForm,
  type AddWorkItem,
} from "@/components/work-items/work-item-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type AddWorkItemDialogProps = { onAdd: AddWorkItem };

export const AddWorkItemDialog = ({ onAdd }: AddWorkItemDialogProps) => (
  <Dialog>
    <DialogTrigger asChild>
      <Button className="self-start">
        <PlusIcon aria-hidden />
        Add a request
      </Button>
    </DialogTrigger>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="font-heading text-xl">
          Add a request
        </DialogTitle>
        <DialogDescription>
          A feature, a fix or a content change. It goes to the end of your list,
          and you can add several in a row.
        </DialogDescription>
      </DialogHeader>
      <WorkItemForm onAdd={onAdd} />
    </DialogContent>
  </Dialog>
);
