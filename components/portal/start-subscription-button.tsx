"use client";

import { useState } from "react";
import { EmbeddedCheckoutButton } from "@/components/billing/embedded-checkout-button";
import { AutoPayCheckbox } from "@/components/portal/auto-pay-checkbox";
import type { ActionResult } from "@/lib/types/action-result";

// Starts the plan's Checkout with the client's auto pay choice.
export type StartSubscriptionAction = (
  autoPay: boolean,
) => Promise<ActionResult<{ clientSecret: string }>>;

type StartSubscriptionButtonProps = {
  planName: string;
  start: StartSubscriptionAction;
};

// Auto pay starts ticked: most clients want the plan to renew on its own.
export const StartSubscriptionButton = ({
  planName,
  start,
}: StartSubscriptionButtonProps) => {
  const [autoPay, setAutoPay] = useState(true);

  return (
    <div className="flex flex-col gap-4 sm:max-w-xs">
      <AutoPayCheckbox checked={autoPay} onCheckedChange={setAutoPay} />
      <EmbeddedCheckoutButton
        dialogTitle={`Start ${planName}`}
        checkout={() => start(autoPay)}
      >
        Start subscription
      </EmbeddedCheckoutButton>
    </div>
  );
};
