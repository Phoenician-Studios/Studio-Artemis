// @vitest-environment node
import Stripe from "stripe";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getStripe, getStripeWebhookSecret } from "@/lib/stripe/client";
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
