"use client";

import {
  useState,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from "react";
import {
  CheckoutLinkForm,
  type CheckoutLinkFormCopy,
} from "@/components/admin/checkout-link-form";
import { CreatedLink } from "@/components/admin/created-link";
import type { CreateCheckoutLink as CreateLink } from "@/components/admin/use-create-link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { MonthlyPlanLinkInput } from "@/lib/validation/billing";

// The server action behind the standard monthly plan form.
export type CreateCheckoutLink = CreateLink<MonthlyPlanLinkInput>;

// Either the standard amount-and-name form, or a dialog's own form that
// hands back the link it created.
type DialogBody =
  | {
      form: CheckoutLinkFormCopy;
      // A server action that creates the link and returns its URL.
      onCreate: CreateCheckoutLink;
      children?: never;
    }
  | {
      children: (onCreated: (url: string) => void) => ReactNode;
      form?: never;
      onCreate?: never;
    };

type CheckoutLinkDialogProps = DialogBody & {
  triggerLabel: string;
  triggerIcon: ComponentType<SVGProps<SVGSVGElement>>;
  triggerVariant?: "default" | "outline";
  title: string;
  description: string;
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
  createdLink = checkoutLink,
  ...body
}: CheckoutLinkDialogProps) => {
  const [createdUrl, setCreatedUrl] = useState<string>();

  // Closing starts over, so the next link never reuses an old one.
  const handleOpenChange = (open: boolean) => {
    if (!open) setCreatedUrl(undefined);
  };

  const renderForm = () =>
    body.children ? (
      body.children(setCreatedUrl)
    ) : (
      <CheckoutLinkForm
        copy={body.form}
        onCreate={body.onCreate}
        onCreated={setCreatedUrl}
      />
    );

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant}>
          <TriggerIcon aria-hidden />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {createdUrl ? (
          <CreatedLink label={createdLink.label} url={createdUrl}>
            {createdLink.message && <p role="status">{createdLink.message}</p>}
          </CreatedLink>
        ) : (
          renderForm()
        )}
      </DialogContent>
    </Dialog>
  );
};
