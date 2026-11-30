"use client";

import { useState, useTransition } from "react";
import { AutoPayCheckbox } from "@/components/portal/auto-pay-checkbox";
import type { ActionResult } from "@/lib/types/action-result";

// Turns auto pay on or off for one running plan.
export type AutoPayAction = (autoPay: boolean) => Promise<ActionResult>;

type PlanAutoPayProps = {
  autoPay: boolean;
  setAutoPay: AutoPayAction;
};

// Shows the new setting straight away: the stored plan only catches up once
// Stripe's webhook confirms it.
export const PlanAutoPay = ({ autoPay, setAutoPay }: PlanAutoPayProps) => {
  const [checked, setChecked] = useState(autoPay);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const handleChange = (next: boolean) => {
    setError(undefined);
    setChecked(next);
    startTransition(async () => {
      const result = await setAutoPay(next);
      if (result.status === "error") {
        setChecked(!next);
        setError(result.message);
      }
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <AutoPayCheckbox
        checked={checked}
        onCheckedChange={handleChange}
        disabled={isPending}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
