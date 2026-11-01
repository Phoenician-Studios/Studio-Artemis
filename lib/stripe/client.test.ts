// @vitest-environment node
import Stripe from "stripe";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getStripe,
  getStripeWebhookSecret,
  isTestModeSecretKey,
  stripeHostOptions,
} from "@/lib/stripe/client";
import { StripeNotConfiguredError } from "@/lib/stripe/errors";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getStripe", () => {
  it("throws a clear error while the secret key is unset", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");

    expect(() => getStripe()).toThrow(StripeNotConfiguredError);
    expect(() => getStripe()).toThrow(/STRIPE_SECRET_KEY/);
  });

  it("returns one shared client once the key is set", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_client");

    const stripe = getStripe();

    expect(stripe).toBeInstanceOf(Stripe);
    expect(getStripe()).toBe(stripe);
  });
});

describe("stripeHostOptions", () => {
  it("talks to Stripe itself by default", () => {
    expect(stripeHostOptions({ NODE_ENV: "development" })).toEqual({});
  });

  it("points the SDK at a stand-in API for end-to-end tests", () => {
    expect(
      stripeHostOptions({
        NODE_ENV: "development",
        STRIPE_API_URL: "http://127.0.0.1:12111",
      }),
    ).toEqual({ host: "127.0.0.1", port: 12111, protocol: "http" });
  });

  it("never sends production keys anywhere but Stripe", () => {
    expect(
      stripeHostOptions({
        NODE_ENV: "production",
        STRIPE_API_URL: "http://127.0.0.1:12111",
      }),
    ).toEqual({});
  });
});

describe("getStripeWebhookSecret", () => {
  it("throws a clear error while the signing secret is unset", () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");

    expect(() => getStripeWebhookSecret()).toThrow(/STRIPE_WEBHOOK_SECRET/);
  });

  it("returns the configured signing secret", () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_client");

    expect(getStripeWebhookSecret()).toBe("whsec_client");
  });
});

describe("isTestModeSecretKey", () => {
  it.each(["sk_test_123", "rk_test_123"])("is true for %s", (key) => {
    expect(isTestModeSecretKey(key)).toBe(true);
  });

  it.each(["sk_live_123", "rk_live_123", "", undefined])(
    "is false for %s",
    (key) => {
      expect(isTestModeSecretKey(key)).toBe(false);
    },
  );
});
