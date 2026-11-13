import { defineConfig, devices } from "@playwright/test";
import { stripeStandInTag } from "./tests/e2e/support/stripe-stand-in";

// E2E_PORT lets parallel worktrees run their own dev server side by side.
const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;
const fakeStripePort = Number(process.env.FAKE_STRIPE_PORT ?? 12111);
const fakeStripeUrl = `http://127.0.0.1:${fakeStripePort}`;

// E2E_TARGET=worker runs the suite against the built Cloudflare Worker
// (`npm run build:worker` first), which is what production serves.
const targetsWorker = process.env.E2E_TARGET === "worker";

// The Worker gets the emulator hosts as wrangler vars, so they must be set.
const requiredEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is unset. Run \`npm run test:e2e:worker\`.`);
  }
  return value;
};

const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  ),
);

export default defineConfig({
  testDir: "./tests/e2e",
  ...(targetsWorker && { grepInvert: new RegExp(stripeStandInTag) }),
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  // Pages compile on first visit in the dev server, so allow for a slow start.
  expect: { timeout: 10_000 },
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "node tests/support/fake-stripe-server.mjs",
      url: `${fakeStripeUrl}/health`,
      env: { ...inheritedEnv, FAKE_STRIPE_PORT: String(fakeStripePort) },
      reuseExistingServer: !process.env.CI,
    },
    targetsWorker
      ? {
          // The Worker reads its env from wrangler vars, not the shell. The
          // Stripe stand-in is ignored in production builds, so billing flows
          // that need it only run against the dev server.
          command: [
            `npx opennextjs-cloudflare preview --port ${port}`,
            `--var FIRESTORE_EMULATOR_HOST:${requiredEnv("FIRESTORE_EMULATOR_HOST")}`,
            `--var FIREBASE_AUTH_EMULATOR_HOST:${requiredEnv("FIREBASE_AUTH_EMULATOR_HOST")}`,
          ].join(" "),
          url: baseURL,
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
        }
      : {
          command: `npm run dev -- --port ${port}`,
          url: baseURL,
          // Stripe calls go to the stand-in above, never to a real account. A
          // reused dev server must have been started with the same variables.
          env: {
            ...inheritedEnv,
            STRIPE_SECRET_KEY: "sk_test_e2e",
            NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_e2e",
            STRIPE_API_URL: fakeStripeUrl,
          },
          reuseExistingServer: !process.env.CI,
        },
  ],
});
