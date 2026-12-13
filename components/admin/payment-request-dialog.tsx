"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useState, type ReactNode } from "react";
import { CreatedLink } from "@/components/admin/created-link";
import {
  PaymentRequestForm,
  type CreatePaymentRequest,
  type PaymentRequestPrefill,
} from "@/components/admin/payment-request-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type PaymentRequestDialogProps = {
  clientName: string;
  // A server action that stores the request and returns its portal URL.
  onCreate: CreatePaymentRequest;
  // Opens the dialog; a "Request payment" button by default.
  trigger?: ReactNode;
  prefill?: PaymentRequestPrefill;
  // Runs once the request is stored, after the link shows.
  onCreated?: () => void;
};

const defaultTrigger = (
  <Button>
    <BanknotesIcon aria-hidden />
    Request payment
  </Button>
);

const changeCount = (count: number) =>
  `${count} ${count === 1 ? "change" : "changes"}`;

const Instructions = ({
  clientName,
  workItemCount,
}: {
  clientName: string;
  workItemCount: number;
}) => (
  <DialogDescription>
    {workItemCount > 0
      ? `Bills ${changeCount(workItemCount)}, one line each. Set each amount, or merge the lines into one package.`
      : "List the services you provided."}{" "}
    {clientName} sees the request in their portal with a Pay button, and it
    stays open until they pay.
  </DialogDescription>
);

export const PaymentRequestDialog = ({
  clientName,
  onCreate,
  trigger = defaultTrigger,
  prefill,
  onCreated,
}: PaymentRequestDialogProps) => {
  const [pageUrl, setPageUrl] = useState<string>();

  // Closing starts over, so the next request never shows an old link.
  const handleOpenChange = (open: boolean) => {
    if (!open) setPageUrl(undefined);
  };

  const handleCreated = (url: string) => {
    setPageUrl(url);
    onCreated?.();
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Request a payment
          </DialogTitle>
          <Instructions
            clientName={clientName}
            workItemCount={prefill?.workItemIds.length ?? 0}
          />
        </DialogHeader>
        {pageUrl ? (
          <CreatedLink label="Payment page" url={pageUrl}>
            <p role="status">
              Sent. {clientName} can pay it from their portal now. Share the
              link if you&apos;d like to tell them yourself; they sign in to
              pay.
            </p>
          </CreatedLink>
        ) : (
          <PaymentRequestForm
            onCreate={onCreate}
            onCreated={handleCreated}
            prefill={prefill}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
