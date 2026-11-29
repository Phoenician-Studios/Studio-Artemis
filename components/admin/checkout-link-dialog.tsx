"use client";

import { useState, type ComponentType, type SVGProps } from "react";
import {
  CheckoutLinkForm,
  type CheckoutLinkFormCopy,
} from "@/components/admin/checkout-link-form";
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

export type CreateCheckoutLink = (
  form: PaymentLinkInput,
) => Promise<ActionResult<{ url: string }>>;

type CheckoutLinkDialogProps = {
  triggerLabel: string;
  triggerIcon: ComponentType<SVGProps<SVGSVGElement>>;
  triggerVariant?: "default" | "outline";
  title: string;
  description: string;
  form: CheckoutLinkFormCopy;
  // A server action that creates the Checkout link and returns its URL.
  onCreate: CreateCheckoutLink;
};

const CreatedLink = ({ url }: { url: string }) => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-col gap-2">
      <Label htmlFor="checkout-link">Checkout link</Label>
      <Input
        id="checkout-link"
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

export const CheckoutLinkDialog = ({
  triggerLabel,
  triggerIcon: TriggerIcon,
  triggerVariant = "default",
  title,
  description,
  form,
  onCreate,
}: CheckoutLinkDialogProps) => {
  const [createdUrl, setCreatedUrl] = useState<string>();

  // Closing starts over, so the next link never reuses an old one.
  const handleOpenChange = (open: boolean) => {
    if (!open) setCreatedUrl(undefined);
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant}>
          <TriggerIcon aria-hidden />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {createdUrl ? (
          <CreatedLink url={createdUrl} />
        ) : (
          <CheckoutLinkForm
            copy={form}
            onCreate={onCreate}
            onCreated={setCreatedUrl}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
