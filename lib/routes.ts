import type { BusinessServiceId } from "@/lib/content/services";
import type { ProjectRequestStatus, WorkItemFilters } from "@/lib/types/models";

// Single source of truth for internal paths, so links never drift from routes.
export const routes = {
  home: "/",
  services: "/services",
  websiteDesign: "/website-design",
  pricing: "/pricing",
  work: "/work",
  aiAssistants: "/ai-assistants",
  contact: "/contact",
  privacy: "/privacy",
  terms: "/terms",
  blog: "/blog",
  signIn: "/sign-in",
  signUp: "/sign-up",
  resetPassword: "/reset-password",
  verifyEmail: "/verify-email",
  portal: "/portal",
  portalRequests: "/portal/requests",
  // Old address of the change list, kept as a redirect to the Requests page.
  portalWorkItems: "/portal/work-items",
  // A blank import sheet, for clients and admins alike.
  workItemsTemplate: "/portal/work-items/template.csv",
  // The signed-in client's own list as a CSV sheet.
  portalWorkItemsCsv: "/portal/work-items/export.csv",
  portalPayments: "/portal/payments",
  portalServices: "/portal/services",
  portalBilling: "/portal/billing",
  portalDemos: "/portal/demos",
  admin: "/admin",
  adminRequests: "/admin/requests",
  adminClients: "/admin/clients",
  // Old address of every client's changes, kept as a redirect to its tab.
  adminWorkItems: "/admin/work-items",
  adminCalls: "/admin/calls",
  adminDemoAccess: "/admin/demo-access",
  adminSettings: "/admin/settings",
  demo: "/demo",
} as const;

// The tabs of the client and admin Requests pages: project requests, and
// changes and bug reports. Projects is the default, so it stays out of URLs.
export const requestsTabs = ["projects", "changes"] as const;

export type RequestsTab = (typeof requestsTabs)[number];

export const adminRequestsTabHref = (tab: RequestsTab = "projects") =>
  tab === "projects"
    ? routes.admin
    : `${routes.admin}?${new URLSearchParams({ tab })}`;

// Project request filters live on the default tab, so they need no `tab`.
export const adminRequestsHref = (status?: ProjectRequestStatus) =>
  status ? `${routes.admin}?${new URLSearchParams({ status })}` : routes.admin;

// Work item filters live on the changes tab. Open items are the list's
// default, so that filter stays out of the URL.
export const adminWorkItemsHref = ({
  client,
  status,
}: Partial<WorkItemFilters> = {}) => {
  const params = new URLSearchParams({
    tab: "changes" satisfies RequestsTab,
  });
  if (client) params.set("client", client);
  if (status && status !== "open") params.set("status", status);
  return `${routes.admin}?${params}`;
};

export const adminRequestHref = (requestId: string) =>
  `${routes.adminRequests}/${encodeURIComponent(requestId)}`;

export const adminClientHref = (uid: string) =>
  `${routes.adminClients}/${encodeURIComponent(uid)}`;

// One client's list as a CSV sheet, named after the client.
export const adminClientWorkItemsCsvHref = (uid: string) =>
  `${adminClientHref(uid)}/work-items.csv`;

export const adminCallHref = (callId: string) =>
  `${routes.adminCalls}/${encodeURIComponent(callId)}`;

// A private demo link; the token is the only credential its holder has.
export const demoHref = (token: string) =>
  `${routes.demo}/${encodeURIComponent(token)}`;

// Where the request form sits, beside the voice demo.
export const demoRequestHref = `${routes.aiAssistants}#demo`;

export const apiBasePath = "/api";

export const apiRoutes = {
  session: `${apiBasePath}/auth/session`,
  stripeWebhook: `${apiBasePath}/stripe/webhook`,
  receptionistCalls: `${apiBasePath}/receptionist/calls`,
  demoChats: `${apiBasePath}/receptionist/chats`,
  // Twilio's webhooks for the phone demo, set on the number at go-live.
  twilioVoice: `${apiBasePath}/receptionist/twilio/voice`,
  twilioStatus: `${apiBasePath}/receptionist/twilio/status`,
} as const;

// Each step of a phone call posts back to the voice webhook.
export const twilioVoiceHref = (step: string) =>
  `${apiRoutes.twilioVoice}?${new URLSearchParams({ step })}`;

const receptionistCallHref = (callId: string) =>
  `${apiRoutes.receptionistCalls}/${encodeURIComponent(callId)}`;

export const receptionistCallTurnsHref = (callId: string) =>
  `${receptionistCallHref(callId)}/turns`;

export const receptionistCallEndHref = (callId: string) =>
  `${receptionistCallHref(callId)}/end`;

const demoChatHref = (callId: string) =>
  `${apiRoutes.demoChats}/${encodeURIComponent(callId)}`;

export const demoChatTurnsHref = (callId: string) =>
  `${demoChatHref(callId)}/turns`;

export const demoChatEndHref = (callId: string) =>
  `${demoChatHref(callId)}/end`;

export const blogPostHref = (slug: string) =>
  `${routes.blog}/${encodeURIComponent(slug)}`;

// Where a service is explained in full. The section ids are the service ids.
export const serviceHref = (serviceId: BusinessServiceId) =>
  `${routes.services}#${serviceId}`;

// Where prices sit on the homepage, for the hero button to jump to.
export const homePricingSectionId = "pricing";

// The price calculator, on the pricing page.
export const calculatorHref = `${routes.pricing}#calculator`;

// `next` is validated where it is used (resolveRedirectPath), not here.
export const withReturnTo = (path: string, returnTo?: string | null) =>
  returnTo ? `${path}?${new URLSearchParams({ next: returnTo })}` : path;

export const signInHref = (returnTo?: string) =>
  withReturnTo(routes.signIn, returnTo);

export const verifyEmailHref = (returnTo?: string) =>
  withReturnTo(routes.verifyEmail, returnTo);

// Continuing from the verification page comes back to it: a verified client is
// sent on to `next`, and anyone else sees that the check ran and failed.
export const verifyEmailCheckParam = "check";

export const verifyEmailCheckHref = (returnTo: string) =>
  `${verifyEmailHref(returnTo)}&${verifyEmailCheckParam}=1`;

// Where Stripe Checkout returns the client. Pages may use the param to show a
// notice, never as payment state: that comes only from webhooks.
export const checkoutOutcomes = ["success", "canceled"] as const;

export type CheckoutOutcome = (typeof checkoutOutcomes)[number];

// Stripe replaces the placeholder with the finished Checkout's id, so the
// page can ask Stripe which request was just paid. Appended raw: encoding
// the braces would stop Stripe from filling it in.
export const checkoutSessionIdParam = "session_id";

export const withCheckoutSessionId = (href: string) =>
  `${href}&${checkoutSessionIdParam}={CHECKOUT_SESSION_ID}`;

export const checkoutReturnHref = (outcome: CheckoutOutcome) =>
  `${routes.portalBilling}?${new URLSearchParams({ checkout: outcome })}`;

export const portalRequestsHref = (tab: RequestsTab = "projects") =>
  tab === "projects"
    ? routes.portalRequests
    : `${routes.portalRequests}?${new URLSearchParams({ tab })}`;

export const portalRequestHref = (requestId: string) =>
  `${routes.portalRequests}/${encodeURIComponent(requestId)}`;

// The signed agreement as a file. Admins use the same address.
export const portalAgreementHref = (requestId: string) =>
  `${portalRequestHref(requestId)}/agreement`;

export const portalPaymentHref = (paymentId: string) =>
  `${routes.portalPayments}/${encodeURIComponent(paymentId)}`;

// Redirects to Stripe's receipt, which offers the PDF download.
export const portalPaymentReceiptHref = (paymentId: string) =>
  `${portalPaymentHref(paymentId)}/receipt`;

// Back on the payment page with a notice when Stripe has no receipt yet.
export const receiptUnavailableHref = (paymentId: string) =>
  `${portalPaymentHref(paymentId)}?${new URLSearchParams({ receipt: "unavailable" })}`;

// Embedded Checkout always completes before returning, so only success
// comes back. A notice only: the request's state comes from the webhook.
export const paymentRequestCheckoutReturnHref = (paymentRequestId: string) =>
  `${portalPaymentHref(paymentRequestId)}?${new URLSearchParams({ checkout: "success" satisfies CheckoutOutcome })}`;
