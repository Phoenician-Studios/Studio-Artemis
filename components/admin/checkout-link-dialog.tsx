"use client";

import { useState, type ComponentType, type SVGProps } from "react";
import {
  CheckoutLinkForm,
  type CheckoutLinkFormCopy,
} from "@/components/admin/checkout-link-form";
import { CreatedLink } from "@/components/admin/created-link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  // A server action that creates the link and returns its URL.
  onCreate: CreateCheckoutLink;
  // Labels the created link, a Checkout link unless it points elsewhere, and
  // says what happens next.
  createdLink?: { label: string; message?: string };
};

const checkoutLink = { label: "Checkout link" };

export const CheckoutLinkDialog = ({
  triggerLabel,
  triggerIcon: TriggerIcon,
  triggerVariant = "default",
  title,
  description,
  form,
  onCreate,
  createdLink = checkoutLink,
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
          <CreatedLink label={createdLink.label} url={createdUrl}>
            {createdLink.message && <p role="status">{createdLink.message}</p>}
          </CreatedLink>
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
