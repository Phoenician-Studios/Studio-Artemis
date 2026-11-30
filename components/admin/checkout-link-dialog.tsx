"use client";

import {
  useState,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from "react";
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

type CheckoutLinkDialogProps = {
  triggerLabel: string;
  triggerIcon: ComponentType<SVGProps<SVGSVGElement>>;
  triggerVariant?: "default" | "outline";
  title: string;
  description: string;
  // The form that creates the link; it hands the URL back when done.
  children: (onCreated: (url: string) => void) => ReactNode;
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
  children,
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
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {createdUrl ? (
          <CreatedLink url={createdUrl} />
        ) : (
          children(setCreatedUrl)
        )}
      </DialogContent>
    </Dialog>
  );
};
