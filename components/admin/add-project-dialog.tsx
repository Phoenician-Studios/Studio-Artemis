"use client";

import { PlusIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import {
  AdminProjectForm,
  type SaveProject,
} from "@/components/admin/admin-project-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type AddProjectDialogProps = {
  clientName: string;
  defaultCompany?: string;
  // A server action bound to the client's account.
  onAdd: SaveProject;
};

// Closes once the project is stored; the refreshed table shows it.
export const AddProjectDialog = ({
  clientName,
  defaultCompany,
  onAdd,
}: AddProjectDialogProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon aria-hidden />
          Add project
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Add a project
          </DialogTitle>
          <DialogDescription>
            Record a project for {clientName}. It shows on {clientName}&apos;s
            Projects tab right away, like a request they sent.
          </DialogDescription>
        </DialogHeader>
        <AdminProjectForm
          variant="add"
          defaultCompany={defaultCompany}
          onSubmit={onAdd}
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
};
