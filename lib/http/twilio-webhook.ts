import "server-only";
import { absoluteUrl } from "@/lib/absolute-url";
import { getTwilioAuthToken } from "@/lib/twilio/config";
import { TwilioNotConfiguredError } from "@/lib/twilio/errors";
import { isValidTwilioSignature } from "@/lib/twilio/signature";
import { renderTwiml, type TwimlVerb } from "@/lib/twilio/twiml";

export const plainResponse = (status: number, message: string) =>
  new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });

/**
 * Reads a Twilio webhook's form body, or answers with the error response to
 * send: 403 when X-Twilio-Signature doesn't match, 503 while
 * TWILIO_AUTH_TOKEN is unset. The signature covers the URL Twilio was given,
 * so it is checked against the site's public URL rather than the Host header,
 * which a proxy may rewrite and a client may forge.
 */
export const readSignedTwilioForm = async (
  request: Request,
): Promise<URLSearchParams | Response> => {
  let authToken: string;
  try {
    authToken = getTwilioAuthToken();
  } catch (error) {
    if (!(error instanceof TwilioNotConfiguredError)) throw error;
    return plainResponse(503, "The phone demo is not configured.");
  }

  const { pathname, search } = new URL(request.url);
  const params = new URLSearchParams(await request.text());
  const isSigned = isValidTwilioSignature({
    authToken,
    url: absoluteUrl(`${pathname}${search}`),
    params,
    signature: request.headers.get("x-twilio-signature"),
  });
  return isSigned ? params : plainResponse(403, "Invalid Twilio signature.");
};

export const twimlResponse = (verbs: readonly TwimlVerb[]) =>
  new Response(renderTwiml(verbs), {
    headers: { "content-type": "text/xml; charset=utf-8" },
  });
