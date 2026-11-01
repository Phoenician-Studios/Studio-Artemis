import "server-only";
import Stripe from "stripe";
import { getServerEnv } from "@/lib/env";
import { StripeNotConfiguredError } from "@/lib/stripe/errors";

// Pinned so webhook payloads and responses keep the shape the mappers expect.
// The webhook endpoint in the Stripe dashboard must use the same version.
export const stripeApiVersion = "2026-10-28.endive";

let stripe: Stripe | undefined;

// Created lazily so `next build` and CI never need a key.
export const getStripe = (): Stripe => {
  const { STRIPE_SECRET_KEY } = getServerEnv();
  if (!STRIPE_SECRET_KEY) {
    throw new StripeNotConfiguredError("STRIPE_SECRET_KEY");
  }

  stripe ??= new Stripe(STRIPE_SECRET_KEY, {
    apiVersion: stripeApiVersion,
    appInfo: { name: "Studio Artemis" },
  });
  return stripe;
};

export const getStripeWebhookSecret = (): string => {
  const { STRIPE_WEBHOOK_SECRET } = getServerEnv();
  if (!STRIPE_WEBHOOK_SECRET) {
    throw new StripeNotConfiguredError("STRIPE_WEBHOOK_SECRET");
  }
  return STRIPE_WEBHOOK_SECRET;
};

// Test-mode secret and restricted keys share the `_test_` infix.
export const isTestModeSecretKey = (key: string | undefined): boolean =>
  /^(sk|rk)_test_/.test(key ?? "");
