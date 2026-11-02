import { describe, expect, it } from "vitest";
import {
  adminRequestHref,
  adminRequestsHref,
  checkoutReturnHref,
  portalRequestHref,
  homeSectionHref,
  blogPostHref,
  signInHref,
  withReturnTo,
} from "@/lib/routes";

describe("homeSectionHref", () => {
  it("links to a section anchor on the homepage", () => {
    expect(homeSectionHref("pricing")).toBe("/#pricing");
  });
});

describe("blogPostHref", () => {
  it("links to a post under the blog", () => {
    expect(blogPostHref("first-website")).toBe("/blog/first-website");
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
