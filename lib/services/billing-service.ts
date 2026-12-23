import "server-only";
import { absoluteUrl } from "@/lib/absolute-url";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { isSigningOpen } from "@/lib/agreements/is-signing-open";
import { getServerEnv } from "@/lib/env";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import {
  createSubscriptionRequestsRepository,
  type SubscriptionRequestsRepository,
} from "@/lib/repositories/subscription-requests-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  checkoutReturnHref,
  paymentRequestCheckoutReturnHref,
  routes,
  withCheckoutSessionId,
} from "@/lib/routes";
import { AgreementUnsignedError } from "@/lib/services/agreement-errors";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
} from "@/lib/services/payment-request-errors";
import { findProjectRequestOrThrow } from "@/lib/services/project-request-errors";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { billingCurrency } from "@/lib/stripe/catalog";
import { isTestModeSecretKey } from "@/lib/stripe/client";
import {
  getStripeGateway,
  type CheckoutLineItem,
  type CheckoutLink,
  type CompletedCheckout,
  type EmbeddedCheckout,
  type MonthlyPlanAmountChange,
  type StripeGateway,
} from "@/lib/stripe/stripe-gateway";
import type {
  AdsAfterEnd,
  CatalogPlanId,
  InvoiceHistory,
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionPlan,
  SubscriptionRequest,
  User,
} from "@/lib/types/models";
import {
  CancellationNotReversibleError,
  ServiceChangedError,
} from "@/lib/stripe/errors";
import { hasReceipt } from "@/lib/validation/payment";
import { isPaymentRequestDue, totalOf } from "@/lib/validation/payment-request";
import { isSubscriptionRequestDue } from "@/lib/validation/subscription-request";
import {
  hasFixedTerm,
  isSubscriptionEnded,
  otherHostingPlanOf,
  type CancellationChoice,
} from "@/lib/validation/subscription";

// What a page learns about the Checkout the client just returned from.
export type { CompletedCheckout } from "@/lib/stripe/stripe-gateway";

export class BillingProfileNotFoundError extends Error {
  constructor(uid: string) {
    super(`User ${uid} has no profile to bill.`);
    this.name = "BillingProfileNotFoundError";
  }
}

export class AlreadySubscribedError extends Error {
  constructor(plan: SubscriptionPlan) {
    super(`The client already has the ${plan} plan.`);
    this.name = "AlreadySubscribedError";
  }
}

// Also thrown for another client's plan, so ids reveal nothing.
export class PlanNotFoundError extends Error {
  constructor(subscriptionId: string) {
    super(`No plan ${subscriptionId} for this client.`);
    this.name = "PlanNotFoundError";
  }
}

export class PlanEndedError extends Error {
  constructor(subscriptionId: string) {
    super(`Plan ${subscriptionId} has ended.`);
    this.name = "PlanEndedError";
  }
}

// The choice belongs to another service, so it says nothing about this one.
export class CancellationChoiceError extends Error {
  constructor(subscriptionId: string, choice: CancellationChoice) {
    super(`Plan ${subscriptionId} can't be canceled with "${choice}".`);
    this.name = "CancellationChoiceError";
  }
}

// Also thrown for another client's payment, so ids reveal nothing.
export class ReceiptNotFoundError extends Error {
  constructor(paymentId: string) {
    super(`No payment ${paymentId} for this client.`);
    this.name = "ReceiptNotFoundError";
  }
}

export class ReceiptUnavailableError extends Error {
  constructor(paymentId: string) {
    super(`Payment ${paymentId} has no receipt yet.`);
    this.name = "ReceiptUnavailableError";
  }
}

export class NoBillingAccountError extends Error {
  constructor() {
    super("The client has no Stripe customer yet.");
    this.name = "NoBillingAccountError";
  }
}

const choicesFor = (plan: SubscriptionPlan): readonly CancellationChoice[] => {
  if (plan === "care_pro") return ["end", "keep_hosting"];
  if (plan === "ads_management") return ["pause_ads", "leave_ads_running"];
  return ["end"];
};

const adsAfterEndFor = (
  choice: CancellationChoice,
): AdsAfterEnd | undefined => {
  if (choice === "pause_ads") return "pause";
  return choice === "leave_ads_running" ? "run" : undefined;
};

type BillingUrls = {
  checkoutSuccess: string;
  checkoutCancel: string;
  portalReturn: string;
  // Clients without an account have no portal to come back to.
  guestCheckoutReturn: string;
  // Where a plan request's embedded Checkout returns, with the session id.
  subscriptionRequestReturn: string;
  // The request's own portal page, where embedded Checkout returns, with
  // the session id.
  paymentRequestReturn: (paymentRequestId: string) => string;
};

type BillingServiceDependencies = {
  stripe: Pick<
    StripeGateway,
    | "createCustomer"
    | "createRequestCustomer"
    | "createSubscriptionCheckout"
    | "createPaymentRequestCheckout"
    | "createPaymentCheckout"
    | "createMonthlyPlanCheckout"
    | "createSubscriptionRequestCheckout"
    | "changeMonthlyPlanAmount"
    | "setAutoPay"
    | "cancelAtPeriodEnd"
    | "switchToHosting"
    | "undoCancellation"
    | "listInvoices"
    | "findReceiptUrl"
    | "findCompletedCheckout"
    | "hasPaymentMethod"
    | "createPortalSession"
  >;
  users: Pick<UsersRepository, "findById" | "setStripeCustomerId">;
  subscriptions: Pick<SubscriptionsRepository, "listByUid" | "findById">;
  projectRequests: Pick<
    ProjectRequestsRepository,
    "findById" | "setStripeCustomerId"
  >;
  payments: Pick<
    PaymentsRepository,
    "findById" | "listByPaymentRequestId" | "replaceIf"
  >;
  paymentRequests: Pick<PaymentRequestsRepository, "findById">;
  subscriptionRequests: Pick<SubscriptionRequestsRepository, "findById">;
  // Whether clients can sign agreements yet, so must before they pay.
  isSigningOpen: () => Promise<boolean>;
  urls: BillingUrls;
  now: () => Date;
};

type PlanCheckout = { uid: string; plan: CatalogPlanId };

type PaymentRequestCheckout = { uid: string; paymentRequestId: string };

type SubscriptionRequestCheckout = {
  uid: string;
  subscriptionRequestId: string;
  autoPay: boolean;
};

type ReceiptLookup = { uid: string; paymentId: string };

type ReturnedCheckout = { uid: string; sessionId: string };

type OwnedPlan = { uid: string; subscriptionId: string };

type PlanAutoPayChange = OwnedPlan & { autoPay: boolean };

type OwnedPlanCancellation = OwnedPlan & {
  choice: CancellationChoice;
  // The date the client was shown. Past a renewal it's no longer true.
  endsOn: Date;
};

type RequestPaymentLink = {
  projectRequestId: string;
  // Each separately stated service or deliverable the link bills.
  lineItems: readonly CheckoutLineItem[];
};

// Stripe's limit on a metadata value, which carries the summary.
const summaryMaxLength = 500;

const summarize = (lineItems: readonly CheckoutLineItem[]): string => {
  const summary = lineItems.map(({ description }) => description).join(" + ");
  return summary.length <= summaryMaxLength
    ? summary
    : `${summary.slice(0, summaryMaxLength - 1)}…`;
};

type RequestMonthlyPlan = {
  projectRequestId: string;
  planName: string;
  // Smallest currency unit (cents), before tax.
  monthlyAmount: number;
};

export const createBillingService = ({
  stripe,
  users,
  subscriptions,
  projectRequests,
  payments,
  paymentRequests,
  subscriptionRequests,
  isSigningOpen,
  urls,
  now,
}: BillingServiceDependencies) => {
  const findProfile = async (uid: string): Promise<User> => {
    const profile = await users.findById(uid);
    if (!profile) {
      throw new BillingProfileNotFoundError(uid);
    }
    return profile;
  };

  const ensureCustomerId = async (uid: string): Promise<string> => {
    const profile = await findProfile(uid);
    if (profile.stripeCustomerId) return profile.stripeCustomerId;

    const customerId = await stripe.createCustomer({
      uid,
      email: profile.email,
      name: profile.displayName,
    });
    await users.setStripeCustomerId(uid, customerId);
    return customerId;
  };

  // Returns which purchase of this plan the checkout would be: earlier ones
  // must all have ended, so a client never pays for the same plan twice.
  const nextPurchaseNumber = async ({
    uid,
    plan,
  }: PlanCheckout): Promise<number> => {
    const earlier = (await subscriptions.listByUid(uid)).filter(
      (subscription) => subscription.plan === plan,
    );
    if (earlier.some(({ status }) => !isSubscriptionEnded(status))) {
      throw new AlreadySubscribedError(plan);
    }
    return earlier.length + 1;
  };

  const checkoutReturnUrls = {
    successUrl: urls.checkoutSuccess,
    cancelUrl: urls.checkoutCancel,
  };

  const startPlanCheckout = async (
    checkout: PlanCheckout,
  ): Promise<EmbeddedCheckout> => {
    const purchaseNumber = await nextPurchaseNumber(checkout);
    const customerId = await ensureCustomerId(checkout.uid);
    return stripe.createSubscriptionCheckout({
      ...checkout,
      purchaseNumber,
      customerId,
      // Embedded Checkout has no cancel step; closing the dialog abandons it.
      returnUrl: urls.checkoutSuccess,
    });
  };

  // A project with an agreement takes no money before the client signs it.
  // Projects without one are billed as before.
  const ensureAgreementSigned = async (
    projectRequestId: string | undefined,
  ): Promise<void> => {
    if (!projectRequestId || !(await isSigningOpen())) return;
    const project = await projectRequests.findById(projectRequestId);
    if (project?.agreement && !project.agreement.signature) {
      throw new AgreementUnsignedError(projectRequestId);
    }
  };

  // Someone else's request is reported missing, so ids reveal nothing.
  const findPayableRequest = async ({
    uid,
    paymentRequestId,
  }: PaymentRequestCheckout): Promise<PaymentRequest> => {
    const request = await paymentRequests.findById(paymentRequestId);
    if (request?.uid !== uid) {
      throw new PaymentRequestNotFoundError(paymentRequestId);
    }
    if (!isPaymentRequestDue(request.status)) {
      throw new PaymentRequestClosedError(paymentRequestId, request.status);
    }
    return request;
  };

  // Checkout starts only when the client clicks Pay, so the request itself
  // never expires. The request is settled by the webhook, never from here.
  const startPaymentRequestCheckout = async (
    checkout: PaymentRequestCheckout,
  ): Promise<EmbeddedCheckout> => {
    const request = await findPayableRequest(checkout);
    await ensureAgreementSigned(request.projectRequestId);
    const customerId = await ensureCustomerId(checkout.uid);
    return stripe.createPaymentRequestCheckout({
      customerId,
      uid: checkout.uid,
      paymentRequestId: request.id,
      ...(request.projectRequestId && {
        projectRequestId: request.projectRequestId,
      }),
      failedSessionIds: request.failedCheckoutSessionIds ?? [],
      description: describePaymentRequest(request.items),
      items: request.items,
      returnUrl: urls.paymentRequestReturn(request.id),
    });
  };

  // Like a payment request, someone else's is reported missing. Only an
  // unsettled one can start; a processing one resumes its open Checkout.
  const findStartableSubscriptionRequest = async ({
    uid,
    subscriptionRequestId,
  }: SubscriptionRequestCheckout): Promise<SubscriptionRequest> => {
    const request = await subscriptionRequests.findById(subscriptionRequestId);
    if (request?.uid !== uid) {
      throw new SubscriptionRequestNotFoundError(subscriptionRequestId);
    }
    if (!isSubscriptionRequestDue(request.status)) {
      throw new SubscriptionRequestClosedError(
        subscriptionRequestId,
        request.status,
      );
    }
    return request;
  };

  // A plan the studio set up, started when the client clicks Start
  // subscription. The webhook fulfils the request once the plan is running.
  const startSubscriptionRequestCheckout = async (
    checkout: SubscriptionRequestCheckout,
  ): Promise<EmbeddedCheckout> => {
    const request = await findStartableSubscriptionRequest(checkout);
    await ensureAgreementSigned(request.projectRequestId);
    const customerId = await ensureCustomerId(checkout.uid);
    return stripe.createSubscriptionRequestCheckout({
      customerId,
      uid: checkout.uid,
      subscriptionRequestId: request.id,
      ...(request.projectRequestId && {
        projectRequestId: request.projectRequestId,
      }),
      failedSubscriptionIds: request.failedSubscriptionIds ?? [],
      ...(request.plan && { plan: request.plan }),
      planName: request.planName,
      monthlyAmount: request.monthlyAmount,
      autoPay: checkout.autoPay,
      // Embedded Checkout has no cancel step; closing the dialog abandons it.
      returnUrl: urls.subscriptionRequestReturn,
    });
  };

  // A client with an account is billed on their own customer, so the payment
  // shows up in their portal; a guest gets one customer per request.
  const ensureRequestCustomerId = async (
    request: ProjectRequest,
  ): Promise<string> => {
    if (request.uid) return ensureCustomerId(request.uid);
    if (request.stripeCustomerId) return request.stripeCustomerId;

    const customerId = await stripe.createRequestCustomer({
      projectRequestId: request.id,
      email: request.email,
      name: request.name,
    });
    await projectRequests.setStripeCustomerId(request.id, customerId);
    return customerId;
  };

  const requestReturnUrls = (request: ProjectRequest) =>
    request.uid
      ? checkoutReturnUrls
      : {
          successUrl: urls.guestCheckoutReturn,
          cancelUrl: urls.guestCheckoutReturn,
        };

  // The webhook may already have settled the payment, so the pending record
  // is only written when nothing is stored yet.
  const recordPendingPayment = (
    link: CheckoutLink,
    request: ProjectRequest,
    { description, amount }: { description: string; amount: number },
  ) =>
    payments.replaceIf(
      {
        id: link.id,
        uid: request.uid,
        projectRequestId: request.id,
        checkoutSessionId: link.id,
        invoiceId: null,
        paymentIntentId: null,
        amount,
        currency: billingCurrency,
        description,
        status: "pending",
        createdAt: now(),
        source: "stripe",
      },
      (stored) => stored === undefined,
    );

  // Deposits and invoices, itemized by SOW phase or deliverable: the admin
  // decides each line. The payment's status only changes from here on
  // through the webhook.
  const createRequestPaymentLink = async ({
    projectRequestId,
    lineItems,
  }: RequestPaymentLink): Promise<CheckoutLink> => {
    const request = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    const customerId = await ensureRequestCustomerId(request);
    const description = summarize(lineItems);
    const link = await stripe.createPaymentCheckout({
      customerId,
      uid: request.uid,
      projectRequestId: request.id,
      description,
      lineItems,
      ...requestReturnUrls(request),
    });
    await recordPendingPayment(link, request, {
      description,
      amount: totalOf(lineItems),
    });
    return link;
  };

  // A plan priced by the admin for one client. Nothing is stored until the
  // webhook reports the subscription, so an abandoned link leaves no trace.
  const createRequestMonthlyPlanLink = async ({
    projectRequestId,
    planName,
    monthlyAmount,
  }: RequestMonthlyPlan): Promise<CheckoutLink> => {
    const request = await findProjectRequestOrThrow(
      projectRequests,
      projectRequestId,
    );
    const customerId = await ensureRequestCustomerId(request);
    return stripe.createMonthlyPlanCheckout({
      customerId,
      uid: request.uid,
      projectRequestId: request.id,
      planName,
      monthlyAmount,
      ...requestReturnUrls(request),
    });
  };

  // Only this client's price changes, never the price list. The stored amount
  // updates when the webhook reports the new price.
  const changePlanAmount = async ({
    subscriptionId,
    monthlyAmount,
  }: MonthlyPlanAmountChange): Promise<void> => {
    const plan = await subscriptions.findById(subscriptionId);
    if (!plan) throw new PlanNotFoundError(subscriptionId);
    if (isSubscriptionEnded(plan.status)) {
      throw new PlanEndedError(subscriptionId);
    }
    await stripe.changeMonthlyPlanAmount({
      subscriptionId: plan.stripeSubscriptionId,
      monthlyAmount,
    });
  };

  // The plan card shows the stored setting, which the webhook updates once
  // Stripe confirms the change.
  const findOpenPlan = async ({
    uid,
    subscriptionId,
  }: OwnedPlan): Promise<Subscription> => {
    const plan = await subscriptions.findById(subscriptionId);
    if (plan?.uid !== uid) {
      throw new PlanNotFoundError(subscriptionId);
    }
    if (isSubscriptionEnded(plan.status)) {
      throw new PlanEndedError(subscriptionId);
    }
    return plan;
  };

  const setPlanAutoPay = async ({
    autoPay,
    ...owned
  }: PlanAutoPayChange): Promise<void> => {
    const plan = await findOpenPlan(owned);
    await stripe.setAutoPay({
      subscriptionId: plan.stripeSubscriptionId,
      autoPay,
    });
  };

  // The client is offered this only when nothing else hosts their website, so
  // finding another plan that does means one of the two is out of date. Going
  // ahead could charge for hosting twice, or take the website offline.
  const keepWebsiteOnline = async (
    plan: Subscription,
    { uid, endsOn }: Pick<OwnedPlanCancellation, "uid" | "endsOn">,
  ): Promise<void> => {
    if (otherHostingPlanOf(plan, await subscriptions.listByUid(uid))) {
      throw new ServiceChangedError(plan.id);
    }
    await stripe.switchToHosting({
      subscriptionId: plan.stripeSubscriptionId,
      endsOn,
    });
  };

  // The stored plan shows its end once the webhook confirms it.
  const cancelPlan = async ({
    choice,
    endsOn,
    ...owned
  }: OwnedPlanCancellation): Promise<void> => {
    const plan = await findOpenPlan(owned);
    if (!choicesFor(plan.plan).includes(choice)) {
      throw new CancellationChoiceError(plan.id, choice);
    }
    if (choice === "keep_hosting") {
      return keepWebsiteOnline(plan, { uid: owned.uid, endsOn });
    }
    const adsAfterEnd = adsAfterEndFor(choice);
    await stripe.cancelAtPeriodEnd({
      subscriptionId: plan.stripeSubscriptionId,
      endsOn,
      ...(adsAfterEnd && { adsAfterEnd }),
    });
  };

  const undoCancellation = async (owned: OwnedPlan): Promise<void> => {
    const plan = await findOpenPlan(owned);
    if (hasFixedTerm(plan)) throw new CancellationNotReversibleError(plan.id);
    await stripe.undoCancellation(plan.stripeSubscriptionId);
  };

  // A paid request's page asks by the request id, so its payment is found
  // through the request when the id isn't a payment's own.
  const findOwnedPayment = async ({
    uid,
    paymentId,
  }: ReceiptLookup): Promise<Payment | undefined> => {
    const payment = await payments.findById(paymentId);
    if (payment) return payment.uid === uid ? payment : undefined;
    const ownedRequestPayments = (
      await payments.listByPaymentRequestId(paymentId)
    ).filter((requestPayment) => requestPayment.uid === uid);
    // One still settling is returned too, so the client is asked to try
    // again rather than told the payment doesn't exist.
    return ownedRequestPayments.find(hasReceipt) ?? ownedRequestPayments[0];
  };

  const findReceiptUrl = async (lookup: ReceiptLookup): Promise<string> => {
    const payment = await findOwnedPayment(lookup);
    if (!payment) {
      throw new ReceiptNotFoundError(lookup.paymentId);
    }
    if (!hasReceipt(payment)) {
      throw new ReceiptUnavailableError(lookup.paymentId);
    }
    const receiptUrl = await stripe.findReceiptUrl({
      paymentIntentId: payment.paymentIntentId,
      invoiceId: payment.invoiceId,
    });
    if (!receiptUrl) {
      throw new ReceiptUnavailableError(lookup.paymentId);
    }
    return receiptUrl;
  };

  // For display only: lets a page hide the Pay or Start button of the request
  // the client just finished paying, until the webhook settles it. Nothing
  // is stored from here.
  const findReturnedCheckout = async ({
    uid,
    sessionId,
  }: ReturnedCheckout): Promise<CompletedCheckout | null> => {
    const { stripeCustomerId } = await findProfile(uid);
    if (!stripeCustomerId) return null;
    return stripe.findCompletedCheckout({
      sessionId,
      customerId: stripeCustomerId,
    });
  };

  // A client who has never paid has no Stripe customer, so no invoices.
  const listInvoices = async (uid: string): Promise<InvoiceHistory> => {
    const { stripeCustomerId } = await findProfile(uid);
    return stripeCustomerId
      ? stripe.listInvoices(stripeCustomerId)
      : { invoices: [], hasOlderInvoices: false };
  };

  const createPortalSession = async (uid: string): Promise<string> => {
    const { stripeCustomerId } = await findProfile(uid);
    if (!stripeCustomerId) {
      throw new NoBillingAccountError();
    }
    return stripe.createPortalSession({
      customerId: stripeCustomerId,
      returnUrl: urls.portalReturn,
    });
  };

  // Unlike Manage billing, this works before the first payment: a client can
  // add a card up front, so their customer is created if needed.
  const createPaymentMethodSession = async (uid: string): Promise<string> =>
    stripe.createPortalSession({
      customerId: await ensureCustomerId(uid),
      returnUrl: urls.portalReturn,
      flow: "payment_method_update",
    });

  const hasPaymentMethod = async (uid: string): Promise<boolean> => {
    const { stripeCustomerId } = await findProfile(uid);
    return stripeCustomerId ? stripe.hasPaymentMethod(stripeCustomerId) : false;
  };

  return {
    startPlanCheckout,
    startPaymentRequestCheckout,
    startSubscriptionRequestCheckout,
    createRequestPaymentLink,
    createRequestMonthlyPlanLink,
    changePlanAmount,
    setPlanAutoPay,
    cancelPlan,
    undoCancellation,
    listInvoices,
    findReceiptUrl,
    findReturnedCheckout,
    createPortalSession,
    createPaymentMethodSession,
    hasPaymentMethod,
  };
};

export type BillingService = ReturnType<typeof createBillingService>;

export const getBillingService = (): BillingService => {
  const db = getAdminFirestore();
  return createBillingService({
    stripe: getStripeGateway(),
    users: createUsersRepository(db),
    subscriptions: createSubscriptionsRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    payments: createPaymentsRepository(db),
    paymentRequests: createPaymentRequestsRepository(db),
    subscriptionRequests: createSubscriptionRequestsRepository(db),
    isSigningOpen,
    urls: {
      checkoutSuccess: absoluteUrl(checkoutReturnHref("success")),
      checkoutCancel: absoluteUrl(checkoutReturnHref("canceled")),
      portalReturn: absoluteUrl(routes.portalBilling),
      guestCheckoutReturn: absoluteUrl(routes.home),
      subscriptionRequestReturn: absoluteUrl(
        withCheckoutSessionId(checkoutReturnHref("success")),
      ),
      paymentRequestReturn: (id) =>
        absoluteUrl(
          withCheckoutSessionId(paymentRequestCheckoutReturnHref(id)),
        ),
    },
    now: () => new Date(),
  });
};

// Reads only the key's prefix and needs no Stripe client, so pages can call
// it during render even while billing is unconfigured.
export const isBillingTestMode = (): boolean =>
  isTestModeSecretKey(getServerEnv().STRIPE_SECRET_KEY);
