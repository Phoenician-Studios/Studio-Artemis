import { isMeasuredPath } from "@/lib/analytics/measured-paths";
import { campaignParts } from "@/lib/validation/campaign";

declare global {
  // The queue Google's script reads. It exists only once analytics started.
  var dataLayer: ArrayLike<unknown>[] | undefined;
}

export type AnalyticsEvent = "generate_lead" | "phone_click" | "booking_click";

// Where a visit came from: campaign tags and Google Ads click ids. Any other
// parameter is left out of the address we report.
const reportedParams = [
  ...campaignParts.map((part) => `utm_${part}`),
  "utm_id",
  "gclid",
  "gbraid",
  "wbraid",
];

// gtag.js ignores arrays and only reads `arguments` objects.
const gtag: (...command: unknown[]) => void = function () {
  // eslint-disable-next-line prefer-rest-params
  globalThis.dataLayer?.push(arguments);
};

const reportedAddress = () => {
  const { origin, pathname, search } = window.location;
  const params = new URLSearchParams(search);
  const reported = new URLSearchParams(
    reportedParams.flatMap((name) => {
      const value = params.get(name);
      // Some mailing tools put the reader's address in the tags.
      return value && !value.includes("@") ? [[name, value]] : [];
    }),
  );
  const query = reported.size > 0 ? `?${reported}` : "";
  return `${origin}${pathname}${query}`;
};

// The site alone: a full address may hold a search, or our own demo token.
const reportedReferrer = () => {
  if (!URL.canParse(document.referrer)) return "";
  const { protocol, host } = new URL(document.referrer);
  return `${protocol}//${host}/`;
};

// Every later event carries these in place of the browser's full addresses.
const reportAddress = () =>
  gtag("set", {
    page_location: reportedAddress(),
    page_referrer: reportedReferrer(),
  });

const isCurrentPageMeasured = () => isMeasuredPath(window.location.pathname);

// Google's script outlives navigation and can send events on its own. It
// checks this switch before each one, so it is read from the current address
// instead of being set on every navigation.
const switchOffOnPrivatePages = (measurementId: string) =>
  Object.defineProperty(window, `ga-disable-${measurementId}`, {
    configurable: true,
    get: () => !isCurrentPageMeasured(),
  });

export const startGoogleAnalytics = (measurementId: string) => {
  if (globalThis.dataLayer) return;

  globalThis.dataLayer = [];
  switchOffOnPrivatePages(measurementId);
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "granted",
  });
  gtag("js", new Date());
  reportAddress();
  gtag("config", measurementId, {
    // Sent by hand, with a cleaned address.
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
};

export const trackPageView = () => {
  if (!isCurrentPageMeasured()) return;
  reportAddress();
  gtag("event", "page_view");
};

/** Counts that something happened. Never pass along what a visitor typed. */
export const trackEvent = (event: AnalyticsEvent) => {
  if (!isCurrentPageMeasured()) return;
  gtag("event", event);
};
