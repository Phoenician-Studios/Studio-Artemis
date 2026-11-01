import "server-only";
import Stripe from "stripe";
import { getServerEnv, type ServerEnv } from "@/lib/env";
import { StripeNotConfiguredError } from "@/lib/stripe/errors";

// Pinned so webhook payloads and responses keep the shape the mappers expect.
// The webhook endpoint in the Stripe dashboard must use the same version.
export const stripeApiVersion = "2026-10-28.endive";

let stripe: Stripe | undefined;

type HostOptions = Pick<Stripe.StripeConfig, "host" | "port" | "protocol">;

// End-to-end tests point the SDK at a local stand-in so no request reaches
// Stripe. Ignored in production, where keys must only ever go to Stripe.
export const stripeHostOptions = ({
  NODE_ENV,
  STRIPE_API_URL,
}: Pick<ServerEnv, "NODE_ENV" | "STRIPE_API_URL">): HostOptions => {
  if (!STRIPE_API_URL || NODE_ENV === "production") return {};

  const url = new URL(STRIPE_API_URL);
  return {
    host: url.hostname,
    ...(url.port && { port: Number(url.port) }),
    protocol: url.protocol === "http:" ? "http" : "https",
  };
};

// Created lazily so `next build` and CI never need a key.
export const getStripe = (): Stripe => {
  const env = getServerEnv();
  if (!env.STRIPE_SECRET_KEY) {
    throw new StripeNotConfiguredError("STRIPE_SECRET_KEY");
  }

  stripe ??= new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: stripeApiVersion,
    appInfo: { name: "Studio Artemis" },
    ...stripeHostOptions(env),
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
