"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useState, type ReactNode } from "react";
import { CreatedLink } from "@/components/admin/created-link";
import {
  PaymentRequestForm,
  type CreatedPaymentRequest,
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

const servicesInstructionFor = (workItemCount: number) => {
  if (workItemCount === 0) return "List the services you provided.";
  if (workItemCount === 1) return "Bills 1 change. Set its price.";
  return `Bills ${changeCount(workItemCount)}. Charge one price for all of them, or price each change.`;
};

const Instructions = ({
  clientName,
  workItemCount,
}: {
  clientName: string;
  workItemCount: number;
}) => (
  <DialogDescription>
    {servicesInstructionFor(workItemCount)} {clientName} sees the request in
    their portal with a Pay button, and it stays open until they pay. If they
    already paid outside Stripe, record it as paid instead.
  </DialogDescription>
);

export const PaymentRequestDialog = ({
  clientName,
  onCreate,
  trigger = defaultTrigger,
  prefill,
  onCreated,
}: PaymentRequestDialogProps) => {
  const [created, setCreated] = useState<CreatedPaymentRequest>();

  // Closing starts over, so the next request never shows an old link.
  const handleOpenChange = (open: boolean) => {
    if (!open) setCreated(undefined);
  };

  const handleCreated = (request: CreatedPaymentRequest) => {
    setCreated(request);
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
        {created ? (
          <CreatedLink label="Payment page" url={created.url}>
            <p role="status">
              {created.isRecordedPaid
                ? `Recorded as paid. ${clientName} sees it as paid in their billing, with no Checkout to pay.`
                : `Sent. ${clientName} can pay it from their portal now. Share the link if you'd like to tell them yourself; they sign in to pay.`}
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
