import { z } from "zod";

export const emulatorProjectId = "demo-studio-artemis";

// Hosting dashboards often save a cleared field as "", which should behave
// like an unset variable so defaults still apply.
const optionalString = () =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().optional(),
  );

const optionalUrl = () =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.url({ protocol: /^https?$/ }).optional(),
  );

const stringWithDefault = (fallback: string) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).default(fallback),
  );

const clientEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  // Discovery call scheduler; the "Book a call" button hides until it is set.
  NEXT_PUBLIC_BOOKING_URL: optionalUrl(),
  // The defaults let the client SDK boot against the emulators with no setup.
  NEXT_PUBLIC_FIREBASE_API_KEY: stringWithDefault("demo-api-key"),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: stringWithDefault(
    `${emulatorProjectId}.firebaseapp.com`,
  ),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: stringWithDefault(emulatorProjectId),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: optionalString(),
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: optionalString(),
  NEXT_PUBLIC_FIREBASE_APP_ID: optionalString(),
  // Mounts embedded plan Checkout on the billing page.
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optionalString(),
});

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  FIREBASE_PROJECT_ID: stringWithDefault(emulatorProjectId),
  FIREBASE_CLIENT_EMAIL: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.email().optional(),
  ),
  FIREBASE_PRIVATE_KEY: optionalString(),
  // Set automatically by `firebase emulators:exec`; set by hand for `npm run dev`.
  FIRESTORE_EMULATOR_HOST: optionalString(),
  FIREBASE_AUTH_EMULATOR_HOST: optionalString(),
  // Optional so builds and CI run without Stripe; billing throws when unset.
  STRIPE_SECRET_KEY: optionalString(),
  STRIPE_WEBHOOK_SECRET: optionalString(),
  // Test-only stand-in for api.stripe.com (Playwright); ignored in production.
  STRIPE_API_URL: optionalUrl(),
  // Optional so builds and CI run without Anthropic; the receptionist demo
  // shows "coming soon" while the key is unset.
  ANTHROPIC_API_KEY: optionalString(),
  RECEPTIONIST_MODEL: stringWithDefault("claude-opus-5-5"),
  // Test-only stand-in for api.anthropic.com (Playwright); ignored in production.
  ANTHROPIC_API_URL: optionalUrl(),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

type EnvSource = Record<string, string | undefined>;

export const parseClientEnv = (source: EnvSource): ClientEnv =>
  clientEnvSchema.parse(source);

export const parseServerEnv = (source: EnvSource): ServerEnv =>
  serverEnvSchema.parse(source);

// Next.js only inlines NEXT_PUBLIC_* values it can see as literal
// `process.env.NAME` reads, so each one is listed explicitly here.
export const clientEnv = parseClientEnv({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_BOOKING_URL: process.env.NEXT_PUBLIC_BOOKING_URL,
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
});

export const getServerEnv = (): ServerEnv => {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  return parseServerEnv(process.env);
};
