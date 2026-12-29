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

// Only "true" turns a flag on, so a typo leaves it off instead of breaking
// every page that reads the environment.
const optionalBoolean = () =>
  z
    .string()
    .optional()
    .transform((value) => value === "true");

const stringWithDefault = (fallback: string) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).default(fallback),
  );

// A mistyped ID turns analytics off instead of breaking every page.
const optionalMeasurementId = () =>
  z
    .string()
    .trim()
    .regex(/^G-[A-Z0-9]+$/)
    .optional()
    .catch(undefined);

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
  // reCAPTCHA Enterprise key that App Check attests the browser with, so only
  // this site can create accounts. App Check stays off while it is unset.
  NEXT_PUBLIC_RECAPTCHA_SITE_KEY: optionalString(),
  // Set by next.config.ts, never by hand: on for Vercel builds only.
  NEXT_PUBLIC_BOT_PROTECTION: optionalBoolean(),
  // Mounts embedded plan Checkout on the billing page.
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optionalString(),
  // Search Console's HTML tag token, for when the domain isn't verified by
  // DNS. Public by nature: it is printed in every page's <head>.
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: optionalString(),
  // Google Analytics 4. Nothing loads from Google while it is unset.
  NEXT_PUBLIC_GA_MEASUREMENT_ID: optionalMeasurementId(),
});

// Dashboards often show numbers spaced out, so spacing and punctuation are
// dropped before the E.164 check.
const optionalE164PhoneNumber = () =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value !== ""
        ? value.replace(/[\s().-]/g, "")
        : undefined,
    z
      .string()
      .regex(/^\+[1-9]\d{6,14}$/, {
        error: "Use the E.164 form, like +15550102030.",
      })
      .optional(),
  );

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
  // Adds sales tax on top of custom monthly plans with Stripe Tax. Turn on
  // only after Stripe Tax is set up (origin address and registrations).
  STRIPE_AUTOMATIC_TAX: optionalBoolean(),
  // Optional so builds, CI and local development run without LaunchDarkly.
  LAUNCHDARKLY_SDK_KEY: optionalString(),
  // Stands in for the show-pricing flag only while the key above is unset.
  SHOW_PRICING: optionalBoolean(),
  // The same, for the sign-agreements flag.
  SIGN_AGREEMENTS: optionalBoolean(),
  // Optional so builds, CI and local development send no email. The studio
  // email's domain must be verified in Plunk.
  PLUNK_SECRET_KEY: optionalString(),
  // Optional so builds and CI run without Anthropic; the receptionist demo
  // shows "coming soon" while the key is unset.
  ANTHROPIC_API_KEY: optionalString(),
  RECEPTIONIST_MODEL: stringWithDefault("claude-opus-5-5"),
  // Test-only stand-in for api.anthropic.com (Playwright); ignored in production.
  ANTHROPIC_API_URL: optionalUrl(),
  // Optional so builds and CI run without Twilio; the phone demo shows "coming
  // soon" until both are set. The token verifies Twilio's webhook signatures.
  TWILIO_AUTH_TOKEN: optionalString(),
  // The demo number callers dial, in E.164 form.
  TWILIO_PHONE_NUMBER: optionalE164PhoneNumber(),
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
  NEXT_PUBLIC_RECAPTCHA_SITE_KEY: process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
  NEXT_PUBLIC_BOT_PROTECTION: process.env.NEXT_PUBLIC_BOT_PROTECTION,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION:
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  NEXT_PUBLIC_GA_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
});

export const getServerEnv = (): ServerEnv => {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  return parseServerEnv(process.env);
};
