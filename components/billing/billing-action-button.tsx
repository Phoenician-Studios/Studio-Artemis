"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/types/action-result";

type BillingActionButtonProps = {
  // A server action that redirects to Stripe on success.
  action: () => Promise<ActionResult>;
  variant?: "default" | "outline";
  children: ReactNode;
};

export const BillingActionButton = ({
  action,
  variant = "default",
  children,
}: BillingActionButtonProps) => {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const handleClick = () => {
    setError(undefined);
    startTransition(async () => {
      const result = await action();
      if (result.status === "error") setError(result.message);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Button variant={variant} disabled={isPending} onClick={handleClick}>
        {children}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
