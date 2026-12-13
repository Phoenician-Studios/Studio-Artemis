import { notFound } from "next/navigation";
import {
  type CheckoutReturnParams,
  isPaymentAwaitingWebhook,
  loadReturnedCheckout,
  type ReturnedCheckout,
} from "@/app/portal/billing/load-returned-checkout";
import { RefreshWhileSettling } from "@/components/billing/refresh-while-settling";
import { EmbeddedCheckoutButton } from "@/components/billing/embedded-checkout-button";
import { BackLink } from "@/components/layout/back-link";
import {
  CheckoutNotice,
  ReceiptUnavailableNotice,
  TestModeBanner,
} from "@/components/portal/billing-notices";
import { PaymentDetails } from "@/components/portal/payment-details";
import { PaymentRequestDetails } from "@/components/portal/payment-request-details";
import { PortalPage } from "@/components/portal/portal-page";
import { ReceiptLink } from "@/components/portal/receipt-link";
import { requireUser } from "@/lib/auth/current-user";
import { formatMoney } from "@/lib/format/currency";
import { portalPaymentHref, routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { isBillingTestMode } from "@/lib/services/billing-service";
import { getClientPortalService } from "@/lib/services/client-portal-service";
import { getWorkItemService } from "@/lib/services/work-item-service";
import { siteConfig } from "@/lib/site-config";
import type { PaymentRequest, WorkItem } from "@/lib/types/models";
import { parseCheckoutOutcome } from "@/lib/validation/checkout-outcome";
import { isRecordedByStudio } from "@/lib/validation/payment";
import { isPaymentRequestDue } from "@/lib/validation/payment-request";
import { startPaymentRequestCheckout } from "../actions";

export const metadata = privatePageMetadata("Payment");

const PayButton = ({ request }: { request: PaymentRequest }) => {
  const amount = formatMoney(request.amount, request.currency);
  return (
    <EmbeddedCheckoutButton
      dialogTitle={`Pay ${amount} to ${siteConfig.name}`}
      checkout={startPaymentRequestCheckout.bind(null, request.id)}
    >
      Pay {amount}
    </EmbeddedCheckoutButton>
  );
};

// A paid request's receipt is found through the request, so its page links
// it by the request id.
type RequestActionState = {
  request: PaymentRequest;
  isDue: boolean;
  // Card payments settle within seconds of Checkout returning, so Pay hides
  // meanwhile.
  isAwaitingWebhook: boolean;
};

const requestAction = ({
  request,
  isDue,
  isAwaitingWebhook,
}: RequestActionState) => {
  if (isAwaitingWebhook) return undefined;
  if (isDue) return <PayButton request={request} />;
  // Money the studio recorded moved outside Stripe, so it has no receipt.
  if (request.status === "paid" && !isRecordedByStudio(request)) {
    return <ReceiptLink paymentId={request.id} />;
  }
  return undefined;
};

const PaymentRequestPage = ({
  request,
  workItems,
  returnedFromCheckout,
  returned,
}: {
  request: PaymentRequest;
  workItems: readonly WorkItem[];
  returnedFromCheckout: boolean;
  returned: ReturnedCheckout | null;
}) => {
  const isDue = isPaymentRequestDue(request.status);
  const isAwaitingWebhook = isPaymentAwaitingWebhook(request, returned);
  return (
    <>
      {isAwaitingWebhook && <RefreshWhileSettling />}
      {isDue && isBillingTestMode() && <TestModeBanner />}
      {/* The webhook may not have landed yet; the notice covers the gap. */}
      {returnedFromCheckout && request.status !== "paid" && (
        <CheckoutNotice outcome="success" />
      )}
      <PaymentRequestDetails
        request={request}
        workItems={workItems}
        action={requestAction({ request, isDue, isAwaitingWebhook })}
      />
    </>
  );
};

// Read only once the request is known to be the signed-in client's.
const loadRequestExtras = (
  uid: string,
  request: PaymentRequest,
  query: CheckoutReturnParams,
) =>
  Promise.all([
    loadReturnedCheckout(uid, query),
    getWorkItemService().listPaymentRequestWorkItems(request),
  ]);

const PortalPaymentPage = async ({
  params,
  searchParams,
}: PageProps<"/portal/payments/[id]">) => {
  const { id } = await params;
  const user = await requireUser(portalPaymentHref(id));
  const [entry, query] = await Promise.all([
    // Someone else's payment is a 404 too, so ids reveal nothing.
    getClientPortalService().findPaymentEntry(user.uid, id),
    searchParams,
  ]);
  if (!entry) notFound();
  const [returned, workItems] =
    entry.kind === "request"
      ? await loadRequestExtras(user.uid, entry.request, query)
      : [null, []];

  return (
    <PortalPage
      title={entry.kind === "request" ? "Payment request" : "Payment"}
      description={
        entry.kind === "request"
          ? `What ${siteConfig.name} has asked you to pay, service by service.`
          : "A payment on your account."
      }
    >
      <BackLink href={routes.portalPayments} label="All payments" />
      {query.receipt === "unavailable" && <ReceiptUnavailableNotice />}
      {entry.kind === "request" ? (
        <PaymentRequestPage
          request={entry.request}
          workItems={workItems}
          returnedFromCheckout={
            parseCheckoutOutcome(query.checkout) === "success"
          }
          returned={returned}
        />
      ) : (
        <PaymentDetails payment={entry.payment} />
      )}
    </PortalPage>
  );
};

export default PortalPaymentPage;
