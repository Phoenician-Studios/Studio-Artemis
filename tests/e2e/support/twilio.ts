import type { APIRequestContext } from "@playwright/test";
// Relative, since playwright.config.ts imports this file too.
import { computeTwilioSignature } from "../../../lib/twilio/signature";

// The app server runs with these (playwright.config.ts), never a real account.
export const e2eTwilioAuthToken = "twilio-e2e-token";
export const e2eTwilioPhoneNumber = "+15550102030";

// The routes check signatures against the public site URL, not the host the
// request reached, just as Twilio signs the URL configured on the number.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Posts a form-encoded webhook signed like Twilio's.
export const postTwilioWebhook = (
  request: APIRequestContext,
  path: string,
  params: Record<string, string>,
) => {
  const form = new URLSearchParams(params);
  return request.post(path, {
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": computeTwilioSignature({
        authToken: e2eTwilioAuthToken,
        url: new URL(path, siteUrl).toString(),
        params: form,
      }),
    },
    data: form.toString(),
  });
};
