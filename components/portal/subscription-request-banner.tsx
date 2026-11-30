import {
  PendingRequestBanner,
  PendingRequestStack,
} from "@/components/portal/pending-request-banner";
import {
  StartSubscriptionButton,
  type StartSubscriptionAction,
} from "@/components/portal/start-subscription-button";
import { formatMoney } from "@/lib/format/currency";
import { siteConfig } from "@/lib/site-config";
import type { SubscriptionRequest } from "@/lib/types/models";

type SubscriptionRequestBannerProps = {
  request: SubscriptionRequest;
  start: StartSubscriptionAction;
};

export const SubscriptionRequestBanner = ({
  request,
  start,
}: SubscriptionRequestBannerProps) => {
  const monthlyAmount = formatMoney(request.monthlyAmount, request.currency);

  return (
    <PendingRequestBanner
      // Tax is added at Checkout from the client's address, so the amount
      // here is before tax.
      message={`${siteConfig.name} set up ${request.planName} for you at ${monthlyAmount} a month, before tax.`}
      sentAt={request.createdAt}
      actions={
        <StartSubscriptionButton planName={request.planName} start={start} />
      }
    />
  );
};

type DueSubscriptionRequestsProps = {
  requests: readonly SubscriptionRequest[];
  startFor: (subscriptionRequestId: string) => StartSubscriptionAction;
};

export const DueSubscriptionRequests = ({
  requests,
  startFor,
}: DueSubscriptionRequestsProps) => (
  <PendingRequestStack>
    {requests.map((request) => (
      <SubscriptionRequestBanner
        key={request.id}
        request={request}
        start={startFor(request.id)}
      />
    ))}
  </PendingRequestStack>
);
