"use server";

import type { EmbeddedCheckoutAction } from "@/components/billing/embedded-checkout-button";
import { requireUser } from "@/lib/auth/current-user";
import { portalPaymentHref, routes } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";
import { getBillingService } from "@/lib/services/billing-service";
import { AgreementUnsignedError } from "@/lib/services/agreement-errors";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
} from "@/lib/services/payment-request-errors";
import { CheckoutAlreadyCompletedError } from "@/lib/stripe/errors";
import { agreementUnsignedMessage } from "@/lib/content/agreement-messages";
import type { ActionResult } from "@/lib/types/action-result";
import type { ClosedPaymentRequestStatus } from "@/lib/validation/payment-request";
import { paymentRequestIdSchema } from "@/lib/validation/admin";

type ActionFailure = Extract<ActionResult, { status: "error" }>;

const failure = (message: string): ActionFailure => ({
  status: "error",
  message,
});

const missingMessage = "This payment request no longer exists.";
const onItsWayMessage =
  "Your payment is already on its way. This page updates once Stripe confirms it.";
const unavailableMessage =
  "We couldn't reach our payment provider. Please try again in a moment.";

const closedMessages: Record<ClosedPaymentRequestStatus, string> = {
  processing: onItsWayMessage,
  paid: "You've already paid this request. Thank you!",
  canceled: `${siteConfig.name} withdrew this request, so there's nothing to pay.`,
};

const failureFor = (error: unknown): ActionFailure => {
  if (error instanceof PaymentRequestNotFoundError) {
    return failure(missingMessage);
  }
  if (error instanceof AgreementUnsignedError) {
    return failure(agreementUnsignedMessage);
  }
  if (error instanceof PaymentRequestClosedError) {
    return failure(closedMessages[error.status]);
  }
  if (error instanceof CheckoutAlreadyCompletedError) {
    return failure(onItsWayMessage);
  }
  console.error("Payment request checkout failed", error);
  return failure(unavailableMessage);
};

// The client secret lets Stripe.js mount Checkout on the request's page.
export const startPaymentRequestCheckout = async (
  paymentRequestId: unknown,
): ReturnType<EmbeddedCheckoutAction> => {
  const parsedId = paymentRequestIdSchema.safeParse(paymentRequestId);
  const user = await requireUser(
    parsedId.success ? portalPaymentHref(parsedId.data) : routes.portalPayments,
  );
  if (!parsedId.success) return failure(missingMessage);

  try {
    const { clientSecret } =
      await getBillingService().startPaymentRequestCheckout({
        uid: user.uid,
        paymentRequestId: parsedId.data,
      });
    return { status: "success", clientSecret };
  } catch (error) {
    return failureFor(error);
  }
};
