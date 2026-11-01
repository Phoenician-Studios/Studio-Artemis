"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { PaymentLinkForm } from "@/components/admin/payment-link-form";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/types/action-result";
import type { PaymentLinkInput } from "@/lib/validation/billing";

type PaymentLinkDialogProps = {
  clientName: string;
  // A server action that creates the Checkout link and returns its URL.
  onCreate: (form: PaymentLinkInput) => Promise<ActionResult<{ url: string }>>;
};

const CreatedLink = ({ url }: { url: string }) => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-col gap-2">
      <Label htmlFor="payment-link">Payment link</Label>
      <Input
        id="payment-link"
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

export const PaymentLinkDialog = ({
  clientName,
  onCreate,
}: PaymentLinkDialogProps) => {
  const [createdUrl, setCreatedUrl] = useState<string>();

  // Closing starts over, so the next payment never reuses an old link.
  const handleOpenChange = (open: boolean) => {
    if (!open) setCreatedUrl(undefined);
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <BanknotesIcon aria-hidden />
          Request payment
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Request a payment
          </DialogTitle>
          <DialogDescription>
            Creates a Stripe Checkout link for {clientName}. Send it to them
            yourself; it expires after 24 hours.
          </DialogDescription>
        </DialogHeader>
        {createdUrl ? (
          <CreatedLink url={createdUrl} />
        ) : (
          <PaymentLinkForm onCreate={onCreate} onCreated={setCreatedUrl} />
        )}
      </DialogContent>
    </Dialog>
  );
};
