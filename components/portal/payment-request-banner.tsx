import { BellAlertIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useId } from "react";
import {
  EmbeddedCheckoutButton,
  type EmbeddedCheckoutAction,
} from "@/components/billing/embedded-checkout-button";
import { Button } from "@/components/ui/button";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import { portalPaymentHref } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";
import type { PaymentRequest } from "@/lib/types/models";

type PaymentRequestBannerProps = {
  request: PaymentRequest;
  // Starts Checkout for this request.
  pay: EmbeddedCheckoutAction;
};

// Shown until the request is paid, so it reads like a notification.
export const PaymentRequestBanner = ({
  request,
  pay,
}: PaymentRequestBannerProps) => {
  const messageId = useId();
  const amount = formatMoney(request.amount, request.currency);

  return (
    <section
      aria-labelledby={messageId}
      className="flex flex-col gap-4 rounded-2xl border border-primary/50 bg-card p-5 sm:flex-row sm:items-center"
    >
      <BellAlertIcon aria-hidden className="size-6 shrink-0 text-primary" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p id={messageId} className="font-medium text-pretty">
          {siteConfig.name} requested {amount} for{" "}
          {describePaymentRequest(request.items)}.
        </p>
        <p className="text-sm text-muted-foreground">
          Sent {formatDate(request.createdAt)}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <Button asChild variant="outline">
          <Link href={portalPaymentHref(request.id)}>View details</Link>
        </Button>
        <EmbeddedCheckoutButton
          dialogTitle={`Pay ${amount} to ${siteConfig.name}`}
          checkout={pay}
        >
          Pay {amount}
        </EmbeddedCheckoutButton>
      </div>
    </section>
  );
};

type DuePaymentRequestsProps = {
  requests: readonly PaymentRequest[];
  payFor: (paymentRequestId: string) => EmbeddedCheckoutAction;
};

export const DuePaymentRequests = ({
  requests,
  payFor,
}: DuePaymentRequestsProps) =>
  requests.length > 0 && (
    <div className="flex flex-col gap-3">
      {requests.map((request) => (
        <PaymentRequestBanner
          key={request.id}
          request={request}
          pay={payFor(request.id)}
        />
      ))}
    </div>
  );
