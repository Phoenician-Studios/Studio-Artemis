import { describe, expect, it } from "vitest";
import {
  adminCallHref,
  adminRequestHref,
  adminRequestsHref,
  adminRequestsTabHref,
  adminWorkItemsHref,
  checkoutReturnHref,
  paymentRequestCheckoutReturnHref,
  portalPaymentHref,
  withCheckoutSessionId,
  portalRequestHref,
  portalRequestsHref,
  blogPostHref,
  demoHref,
  receptionistCallEndHref,
  receptionistCallTurnsHref,
  serviceHref,
  signInHref,
  startProjectHref,
  twilioVoiceHref,
  verifyEmailCheckHref,
  verifyEmailHref,
  withReturnTo,
} from "@/lib/routes";

describe("blogPostHref", () => {
  it("links to a post under the blog", () => {
    expect(blogPostHref("first-website")).toBe("/blog/first-website");
  });
});

describe("demoHref", () => {
  it("links to a private demo by its token", () => {
    expect(demoHref("abc_DEF-123")).toBe("/demo/abc_DEF-123");
  });
});

describe("signInHref", () => {
  it("links to the sign-in page", () => {
    expect(signInHref()).toBe("/sign-in");
  });

  it("carries the page to return to after signing in", () => {
    expect(signInHref("/portal/billing?tab=plan")).toBe(
      "/sign-in?next=%2Fportal%2Fbilling%3Ftab%3Dplan",
    );
  });
});

describe("verifyEmailHref", () => {
  it("carries the page to return to once the email is verified", () => {
    expect(verifyEmailHref("/portal/billing")).toBe(
      "/verify-email?next=%2Fportal%2Fbilling",
    );
  });
});

describe("verifyEmailCheckHref", () => {
  it("comes back to the verification page marked as a check", () => {
    expect(verifyEmailCheckHref("/portal/billing")).toBe(
      "/verify-email?next=%2Fportal%2Fbilling&check=1",
    );
  });
});

describe("withReturnTo", () => {
  it("adds the return path to any page", () => {
    expect(withReturnTo("/sign-up", "/portal")).toBe("/sign-up?next=%2Fportal");
  });

  it("leaves the page alone without a return path", () => {
    expect(withReturnTo("/sign-up", null)).toBe("/sign-up");
  });
});

describe("checkoutReturnHref", () => {
  it("returns from Stripe Checkout to the billing page", () => {
    expect(checkoutReturnHref("success")).toBe(
      "/portal/billing?checkout=success",
    );
    expect(checkoutReturnHref("canceled")).toBe(
      "/portal/billing?checkout=canceled",
    );
  });
});

describe("adminRequestsHref", () => {
  it("lists every request without a filter", () => {
    expect(adminRequestsHref()).toBe("/admin");
  });

  it("filters the list by status", () => {
    expect(adminRequestsHref("quoted")).toBe("/admin?status=quoted");
  });
});

describe("adminRequestsTabHref", () => {
  it("leaves the default projects tab out of the URL", () => {
    expect(adminRequestsTabHref()).toBe("/admin");
    expect(adminRequestsTabHref("projects")).toBe("/admin");
  });

  it("opens the changes tab", () => {
    expect(adminRequestsTabHref("changes")).toBe("/admin?tab=changes");
  });
});

describe("adminWorkItemsHref", () => {
  it("opens the changes tab, leaving the default open items out of the URL", () => {
    expect(adminWorkItemsHref()).toBe("/admin?tab=changes");
    expect(adminWorkItemsHref({ status: "open" })).toBe("/admin?tab=changes");
  });

  it("filters by client and status together, keeping the tab", () => {
    expect(adminWorkItemsHref({ client: "ada uid", status: "done" })).toBe(
      "/admin?tab=changes&client=ada+uid&status=done",
    );
    expect(adminWorkItemsHref({ status: "all" })).toBe(
      "/admin?tab=changes&status=all",
    );
  });
});

describe("adminRequestHref", () => {
  it("links to one request, escaping its id", () => {
    expect(adminRequestHref("abc 123")).toBe("/admin/requests/abc%20123");
  });
});

describe("portalRequestHref", () => {
  it("points at one request's detail page", () => {
    expect(portalRequestHref("req 1")).toBe("/portal/requests/req%201");
  });
});

describe("portalRequestsHref", () => {
  it("keeps the default projects tab out of the URL", () => {
    expect(portalRequestsHref()).toBe("/portal/requests");
    expect(portalRequestsHref("projects")).toBe("/portal/requests");
  });

  it("links to the changes tab", () => {
    expect(portalRequestsHref("changes")).toBe("/portal/requests?tab=changes");
  });
});

describe("portalPaymentHref", () => {
  it("points at one payment's page", () => {
    expect(portalPaymentHref("pr 1")).toBe("/portal/payments/pr%201");
  });
});

describe("paymentRequestCheckoutReturnHref", () => {
  it("returns from embedded Checkout to the request's own page", () => {
    expect(paymentRequestCheckoutReturnHref("pr_1")).toBe(
      "/portal/payments/pr_1?checkout=success",
    );
  });
});

describe("adminCallHref", () => {
  it("links to one receptionist call in the admin", () => {
    expect(adminCallHref("abc_-1")).toBe("/admin/calls/abc_-1");
  });
});

describe("receptionist call API paths", () => {
  it("nest turns and the end of a call under the call", () => {
    expect(receptionistCallTurnsHref("abc")).toBe(
      "/api/receptionist/calls/abc/turns",
    );
    expect(receptionistCallEndHref("abc")).toBe(
      "/api/receptionist/calls/abc/end",
    );
  });
});

describe("twilioVoiceHref", () => {
  it("names the step of the call in the query", () => {
    expect(twilioVoiceHref("code")).toBe(
      "/api/receptionist/twilio/voice?step=code",
    );
  });
});

describe("withCheckoutSessionId", () => {
  it("leaves Stripe's placeholder unencoded so Stripe fills it in", () => {
    expect(
      withCheckoutSessionId(paymentRequestCheckoutReturnHref("pr_1")),
    ).toBe(
      "/portal/payments/pr_1?checkout=success&session_id={CHECKOUT_SESSION_ID}",
    );
  });
});

describe("serviceHref", () => {
  it("links to a service's section on the services page", () => {
    expect(serviceHref("google-ads")).toBe("/services#google-ads");
  });
});

describe("startProjectHref", () => {
  it("carries the picked services", () => {
    expect(startProjectHref(["google-business", "logo"])).toBe(
      "/start-project?services=google-business,logo",
    );
  });

  it("is the plain form with nothing picked", () => {
    expect(startProjectHref([])).toBe("/start-project");
  });
});
