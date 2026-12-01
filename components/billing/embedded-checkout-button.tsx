"use client";

import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { getStripeJs } from "@/lib/stripe/browser";
import type { ActionResult } from "@/lib/types/action-result";

// A server action that starts (or reuses) a Checkout Session.
export type EmbeddedCheckoutAction = () => Promise<
  ActionResult<{ clientSecret: string }>
>;

type EmbeddedCheckoutButtonProps = {
  // Names the Checkout dialog, like "Subscribe to Care Pro".
  dialogTitle: string;
  checkout: EmbeddedCheckoutAction;
  children: ReactNode;
};

const paymentsUnavailableMessage =
  "Payments aren't available right now. Please try again later.";

// Mounts Stripe's embedded Checkout in a dialog on our own page.
export const EmbeddedCheckoutButton = ({
  dialogTitle,
  checkout,
  children,
}: EmbeddedCheckoutButtonProps) => {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [clientSecret, setClientSecret] = useState<string>();
  const stripeJs = getStripeJs();

  const handleClick = () => {
    setError(undefined);
    if (!stripeJs) {
      setError(paymentsUnavailableMessage);
      return;
    }
    startTransition(async () => {
      const result = await checkout();
      if (result.status === "error") {
        setError(result.message);
        return;
      }
      setClientSecret(result.clientSecret);
    });
  };

  // Closing unmounts Checkout; reopening reuses the same open session.
  const handleOpenChange = (open: boolean) => {
    if (!open) setClientSecret(undefined);
  };

  return (
    <div className="flex flex-col gap-2">
      <Button disabled={isPending} onClick={handleClick}>
        {children}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Dialog open={Boolean(clientSecret)} onOpenChange={handleOpenChange}>
        {/* Stripe draws its form on white in either theme, so the dialog is
            always light; its title and close button follow. */}
        <DialogContent
          data-theme="light"
          className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-xl"
        >
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription className="sr-only">
            Secure payment form provided by Stripe.
          </DialogDescription>
          {clientSecret && stripeJs && (
            <EmbeddedCheckoutProvider
              stripe={stripeJs}
              options={{ clientSecret }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
