"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { CreatedLink } from "@/components/admin/created-link";
import {
  PaymentRequestForm,
  type CreatePaymentRequest,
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
};

export const PaymentRequestDialog = ({
  clientName,
  onCreate,
}: PaymentRequestDialogProps) => {
  const [pageUrl, setPageUrl] = useState<string>();

  // Closing starts over, so the next request never shows an old link.
  const handleOpenChange = (open: boolean) => {
    if (!open) setPageUrl(undefined);
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <BanknotesIcon aria-hidden />
          Request payment
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Request a payment
          </DialogTitle>
          <DialogDescription>
            List the services you provided. {clientName} sees the request in
            their portal with a Pay button, and it stays open until they pay.
          </DialogDescription>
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
          <PaymentRequestForm onCreate={onCreate} onCreated={setPageUrl} />
        )}
      </DialogContent>
    </Dialog>
  );
};
