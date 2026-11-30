"use client";

import { useId, type ReactNode } from "react";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type CreatedLinkProps = {
  label: string;
  url: string;
  // Says what happens next, above the link.
  children?: ReactNode;
};

// The last step of an admin dialog that made something to send a client.
export const CreatedLink = ({ label, url, children }: CreatedLinkProps) => {
  const inputId = useId();
  return (
    <div className="flex flex-col gap-4">
      {children}
      <div className="flex flex-col gap-2">
        <Label htmlFor={inputId}>{label}</Label>
        <Input
          id={inputId}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
        />
      </div>
      <CopyLinkButton url={url} />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button">Done</Button>
        </DialogClose>
      </DialogFooter>
    </div>
  );
};
