import { createHmac, timingSafeEqual } from "node:crypto";

type SignedRequest = {
  authToken: string;
  // The full URL Twilio requested, as configured on the number, query included.
  url: string;
  // The form-encoded POST body.
  params: URLSearchParams;
};

const byKeyThenValue = (
  [keyA, valueA]: [string, string],
  [keyB, valueB]: [string, string],
) => (keyA === keyB ? compare(valueA, valueB) : compare(keyA, keyB));

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Twilio's request signature: HMAC-SHA1, keyed with the account's auth token,
 * over the URL followed by every POST parameter's name and value, sorted by
 * name, base64 encoded.
 * https://www.twilio.com/docs/usage/security#validating-requests
 */
export const computeTwilioSignature = ({
  authToken,
  url,
  params,
}: SignedRequest): string => {
  const signed = [...params.entries()]
    .sort(byKeyThenValue)
    .reduce((data, [key, value]) => data + key + value, url);
  return createHmac("sha1", authToken).update(signed, "utf8").digest("base64");
};

export const isValidTwilioSignature = ({
  signature,
  ...request
}: SignedRequest & { signature: string | null }): boolean => {
  if (!signature) return false;
  const expected = Buffer.from(computeTwilioSignature(request));
  const received = Buffer.from(signature);
  // Compared in constant time so the signature can't be guessed byte by byte.
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
};
