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

export type PlanCheckoutAction = () => Promise<
  ActionResult<{ clientSecret: string }>
>;

type PlanCheckoutButtonProps = {
  planName: string;
  checkout: PlanCheckoutAction;
  children: ReactNode;
};

const paymentsUnavailableMessage =
  "Payments aren't available right now. Please try again later.";

export const PlanCheckoutButton = ({
  planName,
  checkout,
  children,
}: PlanCheckoutButtonProps) => {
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
        <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-xl">
          <DialogTitle className="text-black">
            Subscribe to {planName}
          </DialogTitle>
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
