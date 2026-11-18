import { computeTwilioSignature } from "@/lib/twilio/signature";

export const testTwilioAuthToken = "twilio-test-token";

// The site URL the routes check signatures against (the default in lib/env).
const siteOrigin = "http://localhost:3000";

type TwilioRequest = {
  path: string;
  params: Record<string, string>;
  // Where the request actually arrives; Twilio signs the public URL.
  origin?: string;
  signature?: string | null;
  signedPath?: string;
  authToken?: string;
};

// A form-encoded POST like Twilio's, signed for `signedPath` (default `path`)
// on the public site URL.
export const twilioRequest = ({
  path,
  params,
  origin = "http://internal-host:8080",
  signedPath = path,
  authToken = testTwilioAuthToken,
  signature = computeTwilioSignature({
    authToken,
    url: `${siteOrigin}${signedPath}`,
    params: new URLSearchParams(params),
  }),
}: TwilioRequest) =>
  new Request(`${origin}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      ...(signature !== null && { "x-twilio-signature": signature }),
    },
    body: new URLSearchParams(params).toString(),
  });
