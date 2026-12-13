"use client";

import { ArrowPathIcon } from "@heroicons/react/24/outline";
import {
  CheckoutLinkDialog,
  type CreateCheckoutLink,
} from "@/components/admin/checkout-link-dialog";
import type { CheckoutLinkFormCopy } from "@/components/admin/checkout-link-form";
import { monthlyPlanFieldsCopy } from "@/components/admin/monthly-plan-fields";
import { monthlyPlanLinkSchema } from "@/lib/validation/billing";

type MonthlyPlanDialogProps = {
  clientName: string;
  onCreate: CreateCheckoutLink;
};

const checkoutPlanForm: CheckoutLinkFormCopy = {
  ...monthlyPlanFieldsCopy,
  schema: monthlyPlanLinkSchema,
  defaultValues: { amount: "", description: "" },
};

// A guest has no portal, so they get a Checkout link instead of a plan
// request; see PlanRequestDialog for clients with an account.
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
    form={checkoutPlanForm}
    onCreate={onCreate}
  />
);
