import {
  decodeJwt,
  errors as joseErrors,
  jwtVerify,
  type JWTPayload,
  type JWTVerifyGetKey,
} from "jose";
import { z } from "zod";
import { usesEmulators } from "@/lib/firebase/emulators";

// The slice of Firebase Admin Auth this app uses, over the Identity Toolkit
// REST API and WebCrypto so it runs on Cloudflare Workers. Token checks follow
// the Admin SDK's: RS256 signature from Google's published keys, then issuer,
// audience, expiry, subject and auth time.

export type DecodedToken = {
  uid: string;
  email?: string;
  name?: unknown;
  admin?: unknown;
  auth_time: number;
};

export type AuthUser = { uid: string; customClaims?: Record<string, unknown> };

export type TokenVerification =
  | {
      kind: "signed";
      idTokenKeys: JWTVerifyGetKey;
      sessionKeys: JWTVerifyGetKey;
    }
  // The Auth emulator issues unsigned tokens; only demo- projects accept them.
  | { kind: "emulator" };

type RestAdminAuthOptions = {
  projectId: string;
  // https://identitytoolkit.googleapis.com, or the emulator's equivalent.
  origin: string;
  authorize: () => Promise<string>;
  tokenVerification: TokenVerification;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
};

export class FirebaseAuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "FirebaseAuthError";
  }
}

type TokenKind = {
  issuerPrefix: string;
  expiredCode: string;
  keys: (verification: TokenVerification) => JWTVerifyGetKey | undefined;
};

const idToken: TokenKind = {
  issuerPrefix: "https://securetoken.google.com/",
  expiredCode: "auth/id-token-expired",
  keys: (verification) =>
    verification.kind === "signed" ? verification.idTokenKeys : undefined,
};

const sessionCookie: TokenKind = {
  issuerPrefix: "https://session.firebase.google.com/",
  expiredCode: "auth/session-cookie-expired",
  keys: (verification) =>
    verification.kind === "signed" ? verification.sessionKeys : undefined,
};

const tokenClaimsSchema = z.looseObject({
  sub: z.string().min(1).max(128),
  auth_time: z.number(),
  email: z.string().optional(),
});

// jose errors that mean "this token is bad". Anything else, such as failing
// to fetch Google's keys, is an outage and must not read as signed out.
const invalidTokenErrors = [
  joseErrors.JWSInvalid,
  joseErrors.JWTInvalid,
  joseErrors.JWTClaimValidationFailed,
  joseErrors.JWSSignatureVerificationFailed,
  joseErrors.JWKSNoMatchingKey,
  joseErrors.JWKSMultipleMatchingKeys,
  joseErrors.JOSEAlgNotAllowed,
  joseErrors.JOSENotSupported,
];

const invalidToken = (detail: string) =>
  new FirebaseAuthError("auth/argument-error", `Invalid token: ${detail}.`);

const toAuthError = (error: unknown, kind: TokenKind): unknown => {
  if (error instanceof joseErrors.JWTExpired) {
    return new FirebaseAuthError(kind.expiredCode, "The token has expired.");
  }
  if (invalidTokenErrors.some((type) => error instanceof type)) {
    return invalidToken(error instanceof Error ? error.message : "malformed");
  }
  return error;
};

const identityToolkitCodes: Record<string, string> = {
  INVALID_ID_TOKEN: "auth/invalid-id-token",
  TOKEN_EXPIRED: "auth/id-token-expired",
  USER_NOT_FOUND: "auth/user-not-found",
  USER_DISABLED: "auth/user-disabled",
  INVALID_SESSION_COOKIE_DURATION: "auth/invalid-session-cookie-duration",
};

const apiErrorSchema = z.object({
  error: z.object({ message: z.string() }),
});

// Identity Toolkit messages look like "INVALID_ID_TOKEN : detail".
const toApiError = async (response: Response): Promise<FirebaseAuthError> => {
  const body: unknown = await response.json().catch(() => undefined);
  const message = apiErrorSchema.safeParse(body).data?.error.message ?? "";
  const [reason = ""] = message.split(" ");
  return new FirebaseAuthError(
    identityToolkitCodes[reason] ?? "auth/internal-error",
    `Identity Toolkit request failed (${response.status}): ${message || response.statusText}`,
  );
};

const userSchema = z.object({
  localId: z.string(),
  disabled: z.boolean().optional(),
  validSince: z.string().optional(),
  customAttributes: z.string().optional(),
});

const lookupSchema = z.object({ users: z.array(userSchema).optional() });

const sessionCookieSchema = z.object({ sessionCookie: z.string().min(1) });

const customClaimsSchema = z.record(z.string(), z.unknown());

const parseCustomClaims = (attributes: string | undefined) =>
  attributes ? customClaimsSchema.parse(JSON.parse(attributes)) : undefined;

export const createRestAdminAuth = ({
  projectId,
  origin,
  authorize,
  tokenVerification,
  fetch = globalThis.fetch,
  now = Date.now,
}: RestAdminAuthOptions) => {
  if (tokenVerification.kind === "emulator" && !usesEmulators(projectId)) {
    throw new Error(
      `Unsigned emulator tokens are only accepted for demo- projects, not "${projectId}".`,
    );
  }

  const nowSeconds = () => Math.floor(now() / 1000);
  const projectUrl = `${origin}/v1/projects/${projectId}`;

  const call = async (path: string, body: unknown): Promise<unknown> => {
    const response = await fetch(`${projectUrl}${path}`, {
      method: "POST",
      headers: {
        authorization: await authorize(),
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw await toApiError(response);
    return response.json();
  };

  const readEmulatorToken = (token: string, issuer: string): JWTPayload => {
    const payload = decodeJwt(token);
    if (payload.iss !== issuer) throw invalidToken("wrong issuer");
    if (payload.aud !== projectId) throw invalidToken("wrong audience");
    if (typeof payload.exp !== "number" || payload.exp <= nowSeconds()) {
      throw new joseErrors.JWTExpired("expired", payload);
    }
    return payload;
  };

  const readSignedToken = async (
    token: string,
    issuer: string,
    keys: JWTVerifyGetKey,
  ): Promise<JWTPayload> =>
    (
      await jwtVerify(token, keys, {
        algorithms: ["RS256"],
        issuer,
        audience: projectId,
        currentDate: new Date(now()),
        requiredClaims: ["exp", "iat"],
      })
    ).payload;

  const verifyToken = async (
    token: string,
    kind: TokenKind,
  ): Promise<DecodedToken> => {
    const issuer = `${kind.issuerPrefix}${projectId}`;
    const keys = kind.keys(tokenVerification);
    try {
      const payload = keys
        ? await readSignedToken(token, issuer, keys)
        : readEmulatorToken(token, issuer);
      const claims = tokenClaimsSchema.safeParse(payload);
      if (!claims.success) throw invalidToken("missing sub or auth_time");
      if (claims.data.auth_time > nowSeconds()) {
        throw invalidToken("auth_time is in the future");
      }
      return { ...claims.data, uid: claims.data.sub };
    } catch (error) {
      throw toAuthError(error, kind);
    }
  };

  const lookupUser = async (query: Record<string, string[]>) => {
    const { users = [] } = lookupSchema.parse(
      await call("/accounts:lookup", query),
    );
    const [user] = users;
    if (!user) {
      throw new FirebaseAuthError("auth/user-not-found", "No such user.");
    }
    return user;
  };

  // Same rule as the Admin SDK: revoking sets validSince, and any token
  // authenticated before it is rejected.
  const assertNotRevoked = async (token: DecodedToken) => {
    const user = await lookupUser({ localId: [token.uid] });
    if (user.disabled) {
      throw new FirebaseAuthError("auth/user-disabled", "User is disabled.");
    }
    if (user.validSince && token.auth_time < Number(user.validSince)) {
      throw new FirebaseAuthError(
        "auth/session-cookie-revoked",
        "The session cookie has been revoked.",
      );
    }
  };

  const verifyIdToken = (token: string) => verifyToken(token, idToken);

  const verifySessionCookie = async (cookie: string, checkRevoked: boolean) => {
    const token = await verifyToken(cookie, sessionCookie);
    if (checkRevoked) await assertNotRevoked(token);
    return token;
  };

  const createSessionCookie = async (
    token: string,
    { expiresIn }: { expiresIn: number },
  ): Promise<string> =>
    sessionCookieSchema.parse(
      await call(":createSessionCookie", {
        idToken: token,
        validDuration: String(Math.floor(expiresIn / 1000)),
      }),
    ).sessionCookie;

  const revokeRefreshTokens = async (uid: string) => {
    await call("/accounts:update", {
      localId: uid,
      validSince: String(nowSeconds()),
    });
  };

  const getUserByEmail = async (email: string): Promise<AuthUser> => {
    const user = await lookupUser({ email: [email] });
    return {
      uid: user.localId,
      customClaims: parseCustomClaims(user.customAttributes),
    };
  };

  const setCustomUserClaims = async (
    uid: string,
    claims: Record<string, unknown>,
  ) => {
    await call("/accounts:update", {
      localId: uid,
      customAttributes: JSON.stringify(claims),
    });
  };

  return {
    verifyIdToken,
    verifySessionCookie,
    createSessionCookie,
    revokeRefreshTokens,
    getUserByEmail,
    setCustomUserClaims,
  };
};

export type RestAdminAuth = ReturnType<typeof createRestAdminAuth>;
