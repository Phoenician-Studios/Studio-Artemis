"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import {
  CheckoutLinkDialog,
  type CreateCheckoutLink,
} from "@/components/admin/checkout-link-dialog";
import type { CheckoutLinkFormCopy } from "@/components/admin/checkout-link-form";
import { paymentLinkSchema } from "@/lib/validation/billing";

type PaymentLinkDialogProps = {
  clientName: string;
  onCreate: CreateCheckoutLink;
};

const paymentLinkForm: CheckoutLinkFormCopy = {
  schema: paymentLinkSchema,
  // The terms ask for a 50% deposit up front, the most common request.
  defaultValues: { amount: "", description: "Project deposit (50%)" },
  amountLabel: "Amount (USD)",
  descriptionLabel: "Description",
  descriptionHint: "Shown to the client on Checkout and their receipt.",
};

export const PaymentLinkDialog = ({
  clientName,
  onCreate,
}: PaymentLinkDialogProps) => (
  <CheckoutLinkDialog
    triggerLabel="Request payment"
    triggerIcon={BanknotesIcon}
    title="Request a payment"
    description={`Creates a Stripe Checkout link for ${clientName}. Send it to them yourself; it expires after 24 hours.`}
    form={paymentLinkForm}
    onCreate={onCreate}
  />
);
