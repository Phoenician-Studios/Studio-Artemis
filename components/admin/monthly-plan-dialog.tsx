"use client";

import { ArrowPathIcon } from "@heroicons/react/24/outline";
import {
  CheckoutLinkDialog,
  type CreateCheckoutLink,
} from "@/components/admin/checkout-link-dialog";
import type { CheckoutLinkFormCopy } from "@/components/admin/checkout-link-form";
import { monthlyPlanLinkSchema } from "@/lib/validation/billing";

// portal: the plan waits in the client's portal until they start it.
// checkoutLink: a guest has no portal, so they get a Checkout link instead.
export type MonthlyPlanDelivery = "portal" | "checkoutLink";

type MonthlyPlanDialogProps = {
  clientName: string;
  delivery: MonthlyPlanDelivery;
  onCreate: CreateCheckoutLink;
};

const monthlyPlanFields = {
  schema: monthlyPlanLinkSchema,
  defaultValues: { amount: "", description: "" },
  amountLabel: "Monthly amount (USD, before tax)",
  amountHint: "Charged every month to the card the client saves.",
  descriptionLabel: "Plan name",
  descriptionHint: "Shown to the client on Checkout and every invoice.",
} satisfies CheckoutLinkFormCopy;

const portalPlanForm: CheckoutLinkFormCopy = {
  ...monthlyPlanFields,
  submitLabel: { idle: "Send to portal", pending: "Sending…" },
};

const descriptionFor = (clientName: string, delivery: MonthlyPlanDelivery) =>
  delivery === "portal"
    ? `${clientName} sees the plan in their portal with a Start subscription button. It stays there until they start it or you withdraw it.`
    : `Creates a Stripe Checkout link that starts a subscription for ${clientName} at the price you set. Send it to them yourself; it expires after 24 hours.`;

export const MonthlyPlanDialog = ({
  clientName,
  delivery,
  onCreate,
}: MonthlyPlanDialogProps) => (
  <CheckoutLinkDialog
    triggerLabel="Set up monthly plan"
    triggerIcon={ArrowPathIcon}
    triggerVariant="outline"
    title="Set up a monthly plan"
    description={descriptionFor(clientName, delivery)}
    form={delivery === "portal" ? portalPlanForm : monthlyPlanFields}
    onCreate={onCreate}
    {...(delivery === "portal" && {
      createdLink: {
        label: "Billing page",
        message: `Sent. ${clientName} can start the plan from their portal now. Share the link if you'd like to tell them yourself; they sign in to start it.`,
      },
    })}
  />
);
