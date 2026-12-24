import { defineConfig, devices } from "@playwright/test";
import {
  e2eTwilioAuthToken,
  e2eTwilioPhoneNumber,
} from "./tests/e2e/support/twilio";

const isCI = Boolean(process.env.CI);

// E2E_PORT lets parallel worktrees run their own dev server side by side.
const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;
const fakeStripePort = Number(process.env.FAKE_STRIPE_PORT ?? 12111);
const fakeStripeUrl = `http://127.0.0.1:${fakeStripePort}`;
const fakeAnthropicPort = Number(process.env.FAKE_ANTHROPIC_PORT ?? 12112);
const fakeAnthropicUrl = `http://127.0.0.1:${fakeAnthropicPort}`;

// CI serves a production build so no test waits for a page to compile.
// NODE_ENV=test at runtime keeps the stand-in Stripe and Anthropic URLs in
// effect: lib/stripe/client.ts and lib/anthropic/client.ts ignore them in
// production. The build itself stays a normal production build.
const appServerCommand = isCI
  ? `npm run build && NODE_ENV=test npm run start -- --port ${port}`
  : `npm run dev -- --port ${port}`;
// The CI command builds before it serves.
const appServerStartTimeoutMs = isCI ? 5 * 60_000 : 60_000;

const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  ),
);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Every test signs up its own accounts and seeds its own data, so workers
  // never share state. CI runners have 2 CPUs.
  workers: isCI ? 2 : undefined,
  reporter: "list",
  // Locally, pages compile on first visit in the dev server, so allow for a
  // slow start.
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
      reuseExistingServer: !isCI,
    },
    {
      command: "node tests/support/fake-anthropic-server.mjs",
      url: `${fakeAnthropicUrl}/health`,
      env: {
        ...inheritedEnv,
        FAKE_ANTHROPIC_PORT: String(fakeAnthropicPort),
      },
      reuseExistingServer: !isCI,
    },
    {
      command: appServerCommand,
      url: baseURL,
      timeout: appServerStartTimeoutMs,
      // Stripe and Anthropic calls go to the stand-ins above, never to a real
      // account. The build reads the same variables, since NEXT_PUBLIC_ values
      // are inlined and prerendered pages read the server ones. A reused dev
      // server must have been started with the same variables.
      env: {
        ...inheritedEnv,
        // Specs cover the site with its prices on; unit tests cover them off.
        // Blank, so a key in .env.local can't hand the choice to LaunchDarkly.
        LAUNCHDARKLY_SDK_KEY: "",
        SHOW_PRICING: "true",
        SIGN_AGREEMENTS: "true",
        // Blank, so a key in .env.local can't send email from a test.
        PLUNK_SECRET_KEY: "",
        STRIPE_SECRET_KEY: "sk_test_e2e",
        NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_e2e",
        STRIPE_API_URL: fakeStripeUrl,
        ANTHROPIC_API_KEY: "sk-ant-e2e",
        ANTHROPIC_API_URL: fakeAnthropicUrl,
        // Turns the phone demo on; specs sign webhooks with the same token.
        TWILIO_AUTH_TOKEN: e2eTwilioAuthToken,
        TWILIO_PHONE_NUMBER: e2eTwilioPhoneNumber,
      },
      reuseExistingServer: !isCI,
    },
  ],
});
