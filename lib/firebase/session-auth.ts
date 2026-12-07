import "server-only";
import type { Auth, DecodedIdToken, UserRecord } from "firebase-admin/auth";
import { getAdminAuth } from "@/lib/firebase/admin";

export type VerifiedIdentity = {
  uid: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  // As of the token's issue time; a session cookie keeps the value it was
  // minted with, so use isEmailVerified for the current state.
  emailVerified: boolean;
  authTime: Date;
};

// The slice of the Admin SDK this module needs, so tests can fake it.
export type AdminAuth = Pick<
  Auth,
  | "verifyIdToken"
  | "createSessionCookie"
  | "verifySessionCookie"
  | "revokeRefreshTokens"
  | "setCustomUserClaims"
> & {
  getUserByEmail: (
    email: string,
  ) => Promise<Pick<UserRecord, "uid" | "customClaims">>;
  getUser: (uid: string) => Promise<Pick<UserRecord, "emailVerified">>;
};

export type SessionAuth = ReturnType<typeof createSessionAuth>;

// Codes that mean "this token or cookie is not a valid session". Anything else
// (network, credentials, quota) is an outage and must not look like sign-out.
const invalidTokenCodes = new Set([
  "auth/argument-error",
  "auth/id-token-expired",
  "auth/id-token-revoked",
  "auth/invalid-id-token",
  "auth/session-cookie-expired",
  "auth/session-cookie-revoked",
  "auth/user-disabled",
  "auth/user-not-found",
]);

const isInvalidTokenError = (error: unknown): boolean =>
  error instanceof Error &&
  "code" in error &&
  typeof error.code === "string" &&
  invalidTokenCodes.has(error.code);

const toIdentity = (token: DecodedIdToken): VerifiedIdentity => ({
  uid: token.uid,
  email: token.email ?? null,
  name: typeof token.name === "string" ? token.name : null,
  isAdmin: token.admin === true,
  emailVerified: token.email_verified === true,
  authTime: new Date(token.auth_time * 1000),
});

const verifyOrUndefined = async (
  verify: () => Promise<DecodedIdToken>,
): Promise<VerifiedIdentity | undefined> => {
  try {
    return toIdentity(await verify());
  } catch (error) {
    if (isInvalidTokenError(error)) {
      return undefined;
    }
    throw error;
  }
};

export const createSessionAuth = (auth: AdminAuth) => ({
  verifyIdToken: (idToken: string) =>
    verifyOrUndefined(() => auth.verifyIdToken(idToken)),

  // `true` checks revocation, so signing out ends the session everywhere.
  verifySessionCookie: (cookie: string) =>
    verifyOrUndefined(() => auth.verifySessionCookie(cookie, true)),

  createSessionCookie: (idToken: string, expiresInMs: number) =>
    auth.createSessionCookie(idToken, { expiresIn: expiresInMs }),

  revokeSessions: (uid: string) => auth.revokeRefreshTokens(uid),

  isEmailVerified: async (uid: string): Promise<boolean> =>
    (await auth.getUser(uid)).emailVerified,

  grantAdminClaim: async (email: string): Promise<string> => {
    const user = await auth.getUserByEmail(email);
    await auth.setCustomUserClaims(user.uid, {
      ...user.customClaims,
      admin: true,
    });
    return user.uid;
  },
});

export const getSessionAuth = (): SessionAuth =>
  createSessionAuth(getAdminAuth());
