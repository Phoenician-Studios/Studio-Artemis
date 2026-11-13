import { importPKCS8, SignJWT } from "jose";
import { z } from "zod";

// Google's OAuth 2.0 service account flow (a signed JWT exchanged for an
// access token), done with fetch + WebCrypto so it runs on Cloudflare Workers.

const tokenEndpoint = "https://oauth2.googleapis.com/token";

const scopes = [
  "https://www.googleapis.com/auth/cloud-platform",
  "https://www.googleapis.com/auth/datastore",
  "https://www.googleapis.com/auth/firebase",
  "https://www.googleapis.com/auth/identitytoolkit",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

// Refresh early so a token never expires between being read and being used.
const refreshMarginMs = 5 * 60 * 1000;

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});

type AccessTokenOptions = {
  clientEmail: string;
  privateKey: string;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
};

export type AccessTokenProvider = () => Promise<string>;

export const createAccessTokenProvider = ({
  clientEmail,
  privateKey,
  fetch = globalThis.fetch,
  now = Date.now,
}: AccessTokenOptions): AccessTokenProvider => {
  let cached: { token: string; refreshAt: number } | undefined;

  const signAssertion = async () =>
    new SignJWT({ scope: scopes })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setIssuer(clientEmail)
      .setSubject(clientEmail)
      .setAudience(tokenEndpoint)
      .setIssuedAt(Math.floor(now() / 1000))
      .setExpirationTime(Math.floor(now() / 1000) + 3600)
      .sign(await importPKCS8(privateKey, "RS256"));

  const requestToken = async () => {
    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: await signAssertion(),
      }),
    });
    if (!response.ok) {
      throw new Error(
        `Google token exchange failed (${response.status}): ${await response.text()}`,
      );
    }
    return tokenResponseSchema.parse(await response.json());
  };

  return async () => {
    if (cached && now() < cached.refreshAt) return cached.token;

    const { access_token, expires_in } = await requestToken();
    cached = {
      token: access_token,
      refreshAt: now() + expires_in * 1000 - refreshMarginMs,
    };
    return access_token;
  };
};
