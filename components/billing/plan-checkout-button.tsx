"use client";

import type { ReactNode } from "react";
import {
  EmbeddedCheckoutButton,
  type EmbeddedCheckoutAction,
} from "@/components/billing/embedded-checkout-button";

export type PlanCheckoutAction = EmbeddedCheckoutAction;

type PlanCheckoutButtonProps = {
  planName: string;
  checkout: PlanCheckoutAction;
  children: ReactNode;
};

export const PlanCheckoutButton = ({
  planName,
  checkout,
  children,
}: PlanCheckoutButtonProps) => (
  <EmbeddedCheckoutButton
    dialogTitle={`Subscribe to ${planName}`}
    checkout={checkout}
  >
    {children}
  </EmbeddedCheckoutButton>
);
