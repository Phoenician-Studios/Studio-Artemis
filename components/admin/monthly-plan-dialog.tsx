"use client";

import { ArrowPathIcon } from "@heroicons/react/24/outline";
import {
  CheckoutLinkDialog,
  type CreateCheckoutLink,
} from "@/components/admin/checkout-link-dialog";
import type { CheckoutLinkFormCopy } from "@/components/admin/checkout-link-form";
import { monthlyPlanLinkSchema } from "@/lib/validation/billing";

type MonthlyPlanDialogProps = {
  clientName: string;
  onCreate: CreateCheckoutLink;
};

const monthlyPlanForm: CheckoutLinkFormCopy = {
  schema: monthlyPlanLinkSchema,
  defaultValues: { amount: "", description: "" },
  amountLabel: "Monthly amount (USD, before tax)",
  amountHint: "Charged every month to the card the client saves.",
  descriptionLabel: "Plan name",
  descriptionHint: "Shown to the client on Checkout and every invoice.",
};

export const MonthlyPlanDialog = ({
  clientName,
  onCreate,
}: MonthlyPlanDialogProps) => (
  <CheckoutLinkDialog
    triggerLabel="Set up monthly plan"
    triggerIcon={ArrowPathIcon}
    triggerVariant="outline"
    title="Set up a monthly plan"
    description={`Creates a Stripe Checkout link that starts a subscription for ${clientName} at the price you set. Send it to them yourself; it expires after 24 hours.`}
    form={monthlyPlanForm}
    onCreate={onCreate}
  />
);
