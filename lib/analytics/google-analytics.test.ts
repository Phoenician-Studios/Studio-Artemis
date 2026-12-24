import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isMeasuredPath } from "@/lib/analytics/measured-paths";

const measurementId = "G-TEST123";

const visit = (path: string) => window.history.pushState(null, "", path);

const commands = () =>
  (window.dataLayer ?? []).map((entry) => Array.from(entry));

const lastOf = (name: string, detail?: string) =>
  commands().findLast(
    ([command, first]) =>
      command === name && (detail === undefined || first === detail),
  );

const isDisabled = () =>
  Reflect.get(window, `ga-disable-${measurementId}`) as unknown;

// Fresh each time: the module remembers the page it last counted.
const load = async () => {
  vi.resetModules();
  return import("@/lib/analytics/google-analytics");
};

const setReferrer = (referrer: string) =>
  vi.spyOn(document, "referrer", "get").mockReturnValue(referrer);

describe("isMeasuredPath", () => {
  it.each(["/", "/website-design", "/contact", "/blog", "/blog/a-post"])(
    "counts %s",
    (path) => expect(isMeasuredPath(path)).toBe(true),
  );

  it.each([
    "/admin",
    "/admin/requests/1",
    "/portal",
    "/demo/secret-token",
    "/sign-in",
    "/sign-up",
    "/reset-password",
    "/verify-email",
    "/something-new",
  ])("leaves out %s", (path) => expect(isMeasuredPath(path)).toBe(false));
});

describe("Google Analytics", () => {
  beforeEach(() => {
    window.dataLayer = undefined;
    visit("/");
  });
  afterEach(() => vi.restoreAllMocks());

  it("starts without ads features or an automatic page view", async () => {
    const { startGoogleAnalytics } = await load();

    startGoogleAnalytics(measurementId);

    expect(lastOf("consent")).toEqual([
      "consent",
      "default",
      {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "granted",
      },
    ]);
    expect(lastOf("config")).toEqual([
      "config",
      measurementId,
      {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      },
    ]);
  });

  it("queues arguments objects, the only form gtag.js reads", async () => {
    const { startGoogleAnalytics } = await load();

    startGoogleAnalytics(measurementId);

    expect(Object.prototype.toString.call(window.dataLayer?.[0])).toBe(
      "[object Arguments]",
    );
  });

  it("starts once, however often the site layout mounts", async () => {
    const { startGoogleAnalytics } = await load();

    startGoogleAnalytics(measurementId);
    startGoogleAnalytics(measurementId);

    expect(commands().filter(([command]) => command === "config")).toHaveLength(
      1,
    );
  });

  it("sends the page and campaign, and nothing else in the address", async () => {
    const { startGoogleAnalytics, trackPageView } = await load();
    setReferrer("https://www.google.com/search?q=private");
    visit(
      "/website-design?utm_source=visit&utm_term=a@example.com&email=a@example.com&token=1#x",
    );

    startGoogleAnalytics(measurementId);
    trackPageView();

    expect(lastOf("set")).toEqual([
      "set",
      {
        page_location: `${location.origin}/website-design?utm_source=visit`,
        page_referrer: "https://www.google.com/",
      },
    ]);
    expect(lastOf("event")).toEqual(["event", "page_view"]);
  });

  it("never passes on a private address as the referrer", async () => {
    const { startGoogleAnalytics, trackPageView } = await load();
    setReferrer(`${location.origin}/demo/secret-token`);

    startGoogleAnalytics(measurementId);
    trackPageView();

    expect(JSON.stringify(commands())).not.toContain("secret-token");
  });

  it("is switched off on private pages, whatever Google's script does", async () => {
    const { startGoogleAnalytics, trackEvent, trackPageView } = await load();
    startGoogleAnalytics(measurementId);
    expect(isDisabled()).toBe(false);

    visit("/demo/secret-token");
    expect(isDisabled()).toBe(true);
    trackPageView();
    trackEvent("generate_lead");
    expect(lastOf("event")).toBeUndefined();

    visit("/contact");
    expect(isDisabled()).toBe(false);
  });

  it("does nothing until it is started", async () => {
    const { trackEvent, trackPageView } = await load();

    trackPageView();
    trackEvent("generate_lead");

    expect(window.dataLayer).toBeUndefined();
  });
});
