"use client";

import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type EditRequestDialogProps = {
  // Names the request for the trigger, which shows only an icon.
  triggerLabel: string;
  title: string;
  description: string;
  // The form, given a callback that closes the dialog once saved.
  children: (onSaved: () => void) => ReactNode;
};

// The shell of the payment and plan request edits. Closes once the change is
// saved; the refreshed page shows it.
export const EditRequestDialog = ({
  triggerLabel,
  title,
  description,
  children,
}: EditRequestDialogProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={triggerLabel}
          title={title}
        >
          <PencilSquareIcon aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children(() => setOpen(false))}
      </DialogContent>
    </Dialog>
  );
};
