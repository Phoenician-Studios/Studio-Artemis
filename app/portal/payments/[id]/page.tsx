import { notFound } from "next/navigation";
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
import { siteConfig } from "@/lib/site-config";
import type { PaymentRequest } from "@/lib/types/models";
import { parseCheckoutOutcome } from "@/lib/validation/checkout-outcome";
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
const requestAction = (request: PaymentRequest, isDue: boolean) => {
  if (isDue) return <PayButton request={request} />;
  if (request.status === "paid") return <ReceiptLink paymentId={request.id} />;
  return undefined;
};

const PaymentRequestPage = ({
  request,
  returnedFromCheckout,
}: {
  request: PaymentRequest;
  returnedFromCheckout: boolean;
}) => {
  const isDue = isPaymentRequestDue(request.status);
  return (
    <>
      {isDue && isBillingTestMode() && <TestModeBanner />}
      {/* The webhook may not have landed yet; the notice covers the gap. */}
      {returnedFromCheckout && request.status !== "paid" && (
        <CheckoutNotice outcome="success" />
      )}
      <PaymentRequestDetails
        request={request}
        action={requestAction(request, isDue)}
      />
    </>
  );
};

const PortalPaymentPage = async ({
  params,
  searchParams,
}: PageProps<"/portal/payments/[id]">) => {
  const { id } = await params;
  const user = await requireUser(portalPaymentHref(id));
  const [entry, { checkout, receipt }] = await Promise.all([
    // Someone else's payment is a 404 too, so ids reveal nothing.
    getClientPortalService().findPaymentEntry(user.uid, id),
    searchParams,
  ]);
  if (!entry) notFound();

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
      {receipt === "unavailable" && <ReceiptUnavailableNotice />}
      {entry.kind === "request" ? (
        <PaymentRequestPage
          request={entry.request}
          returnedFromCheckout={parseCheckoutOutcome(checkout) === "success"}
        />
      ) : (
        <PaymentDetails payment={entry.payment} />
      )}
    </PortalPage>
  );
};

export default PortalPaymentPage;
