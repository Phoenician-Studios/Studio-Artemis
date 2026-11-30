import Link from "next/link";
import {
  EmbeddedCheckoutButton,
  type EmbeddedCheckoutAction,
} from "@/components/billing/embedded-checkout-button";
import {
  PendingRequestBanner,
  PendingRequestStack,
} from "@/components/portal/pending-request-banner";
import { Button } from "@/components/ui/button";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { formatMoney } from "@/lib/format/currency";
import { portalPaymentHref } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";
import type { PaymentRequest } from "@/lib/types/models";

type PaymentRequestBannerProps = {
  request: PaymentRequest;
  // Starts Checkout for this request.
  pay: EmbeddedCheckoutAction;
};

export const PaymentRequestBanner = ({
  request,
  pay,
}: PaymentRequestBannerProps) => {
  const amount = formatMoney(request.amount, request.currency);

  return (
    <PendingRequestBanner
      message={`${siteConfig.name} requested ${amount} for ${describePaymentRequest(request.items)}.`}
      sentAt={request.createdAt}
      actions={
        <>
          <Button asChild variant="outline">
            <Link href={portalPaymentHref(request.id)}>View details</Link>
          </Button>
          <EmbeddedCheckoutButton
            dialogTitle={`Pay ${amount} to ${siteConfig.name}`}
            checkout={pay}
          >
            Pay {amount}
          </EmbeddedCheckoutButton>
        </>
      }
    />
  );
};

type DuePaymentRequestsProps = {
  requests: readonly PaymentRequest[];
  payFor: (paymentRequestId: string) => EmbeddedCheckoutAction;
};

export const DuePaymentRequests = ({
  requests,
  payFor,
}: DuePaymentRequestsProps) => (
  <PendingRequestStack>
    {requests.map((request) => (
      <PaymentRequestBanner
        key={request.id}
        request={request}
        pay={payFor(request.id)}
      />
    ))}
  </PendingRequestStack>
);
