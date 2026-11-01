// @vitest-environment node
import {
  getRedirectUrl,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { config, proxy } from "@/proxy";

const request = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { cookie } : {},
  });

describe("proxy matcher", () => {
  it.each(["/portal", "/portal/billing", "/admin", "/admin/requests/1"])(
    "guards %s",
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, nextConfig, url })).toBe(
        true,
      );
    },
  );

  it.each([
    "/",
    "/sign-in",
    "/start-project",
    "/portalish",
    "/api/auth/session",
  ])("leaves %s alone", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url })).toBe(
      false,
    );
  });
});

describe("proxy", () => {
  it("sends a signed-out visitor to sign in, remembering the page", () => {
    const response = proxy(request("/portal/billing?tab=plan"));

    expect(getRedirectUrl(response)).toBe(
      "http://localhost:3000/sign-in?next=%2Fportal%2Fbilling%3Ftab%3Dplan",
    );
  });

  it("lets a request with a session cookie through", () => {
    const response = proxy(request("/portal", "session=cookie-value"));

    expect(getRedirectUrl(response)).toBeNull();
  });
});
