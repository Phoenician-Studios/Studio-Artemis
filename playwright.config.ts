import { defineConfig, devices } from "@playwright/test";
import {
  e2eTwilioAuthToken,
  e2eTwilioPhoneNumber,
} from "./tests/e2e/support/twilio";

// E2E_PORT lets parallel worktrees run their own dev server side by side.
const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;
const fakeStripePort = Number(process.env.FAKE_STRIPE_PORT ?? 12111);
const fakeStripeUrl = `http://127.0.0.1:${fakeStripePort}`;
const fakeAnthropicPort = Number(process.env.FAKE_ANTHROPIC_PORT ?? 12112);
const fakeAnthropicUrl = `http://127.0.0.1:${fakeAnthropicPort}`;

const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  ),
);

export default defineConfig({
  testDir: "./tests/e2e",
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
    {
      command: "node tests/support/fake-anthropic-server.mjs",
      url: `${fakeAnthropicUrl}/health`,
      env: {
        ...inheritedEnv,
        FAKE_ANTHROPIC_PORT: String(fakeAnthropicPort),
      },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run dev -- --port ${port}`,
      url: baseURL,
      // Stripe and Anthropic calls go to the stand-ins above, never to a real
      // account. A reused dev server must have been started with the same
      // variables.
      env: {
        ...inheritedEnv,
        STRIPE_SECRET_KEY: "sk_test_e2e",
        NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_e2e",
        STRIPE_API_URL: fakeStripeUrl,
        ANTHROPIC_API_KEY: "sk-ant-e2e",
        ANTHROPIC_API_URL: fakeAnthropicUrl,
        // Turns the phone demo on; specs sign webhooks with the same token.
        TWILIO_AUTH_TOKEN: e2eTwilioAuthToken,
        TWILIO_PHONE_NUMBER: e2eTwilioPhoneNumber,
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
