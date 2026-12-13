"use client";

import { PencilSquareIcon } from "@heroicons/react/24/outline";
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
import type { ProjectRequest } from "@/lib/types/models";

type EditProjectDialogProps = {
  project: ProjectRequest;
  // A server action bound to the project.
  onSave: SaveProject;
};

// The Add project form, filled in with the stored answers. Closes once the
// change is saved; the refreshed page shows it.
export const EditProjectDialog = ({
  project,
  onSave,
}: EditProjectDialogProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PencilSquareIcon aria-hidden />
          Edit project
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Edit project
          </DialogTitle>
          <DialogDescription>
            A client with an account sees your changes on their Projects tab as
            soon as you save.
          </DialogDescription>
        </DialogHeader>
        <AdminProjectForm
          variant="edit"
          project={project}
          onSubmit={onSave}
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
};
