import "server-only";
import { sessionDurationMs } from "@/lib/auth/session-cookie";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  getSessionAuth,
  type SessionAuth,
  type VerifiedIdentity,
} from "@/lib/firebase/session-auth";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import type { User, UserRole } from "@/lib/types/models";

export type SessionUser = Pick<
  VerifiedIdentity,
  "uid" | "email" | "name" | "isAdmin" | "emailVerified"
>;

export class AuthenticationError extends Error {
  override name = "AuthenticationError";
}

export class AccountNotFoundError extends Error {
  override name = "AccountNotFoundError";

  constructor(readonly email: string) {
    super(`No account uses ${email}.`);
  }
}

export class AlreadyAdminError extends Error {
  override name = "AlreadyAdminError";

  constructor(readonly email: string) {
    super(`${email} is already an admin.`);
  }
}

// Firebase recommends only minting a session cookie right after sign-in, so a
// leaked ID token can't be turned into a long-lived session later.
const recentSignInWindowMs = 5 * 60 * 1000;

const roleFor = (identity: VerifiedIdentity): UserRole =>
  identity.isAdmin ? "admin" : "client";

type AuthServiceDependencies = {
  sessionAuth: SessionAuth;
  users: Pick<UsersRepository, "findById" | "save" | "setRole">;
  now: () => Date;
};

export const createAuthService = ({
  sessionAuth,
  users,
  now,
}: AuthServiceDependencies) => {
  const assertRecentSignIn = (identity: VerifiedIdentity) => {
    const signInAgeMs = now().getTime() - identity.authTime.getTime();
    if (signInAgeMs > recentSignInWindowMs) {
      throw new AuthenticationError("Sign in again to start a session.");
    }
  };

  const newProfile = (identity: VerifiedIdentity, email: string): User => ({
    id: identity.uid,
    email,
    displayName: identity.name,
    role: roleFor(identity),
    stripeCustomerId: null,
    createdAt: now(),
  });

  // The custom claim is the source of truth; the profile role only mirrors it.
  const syncProfile = async (identity: VerifiedIdentity) => {
    if (!identity.email) {
      throw new AuthenticationError("An email address is required.");
    }

    const profile = await users.findById(identity.uid);
    if (!profile) {
      await users.save(newProfile(identity, identity.email));
      return;
    }
    if (profile.role !== roleFor(identity)) {
      await users.setRole(identity.uid, roleFor(identity));
    }
  };

  const createSession = async (idToken: string): Promise<string> => {
    const identity = await sessionAuth.verifyIdToken(idToken);
    if (!identity) {
      throw new AuthenticationError("The ID token is invalid.");
    }

    assertRecentSignIn(identity);
    await syncProfile(identity);
    return sessionAuth.createSessionCookie(idToken, sessionDurationMs);
  };

  // The cookie keeps the claim it was minted with, so a verification link
  // clicked after signing up only shows in the account itself.
  const isEmailVerifiedNow = async (identity: VerifiedIdentity) =>
    identity.emailVerified || sessionAuth.isEmailVerified(identity.uid);

  const findSessionUser = async (
    sessionCookie: string,
  ): Promise<SessionUser | undefined> => {
    const identity = await sessionAuth.verifySessionCookie(sessionCookie);
    if (!identity) return undefined;

    const { uid, email, name, isAdmin } = identity;
    return {
      uid,
      email,
      name,
      isAdmin,
      emailVerified: await isEmailVerifiedNow(identity),
    };
  };

  const endSession = async (sessionCookie: string): Promise<void> => {
    const identity = await sessionAuth.verifySessionCookie(sessionCookie);
    if (identity) {
      await sessionAuth.revokeSessions(identity.uid);
    }
  };

  // Revoking ends existing sessions so the next sign-in carries the claim.
  // The profile role is written last, so a claim without it marks a grant
  // that failed partway, and a retry finishes it instead of refusing.
  const grantAdmin = async (email: string): Promise<string> => {
    const grant = await sessionAuth.grantAdminClaim(email);
    if (!grant) throw new AccountNotFoundError(email);

    const { uid } = grant;
    const profile = await users.findById(uid);
    if (grant.alreadyAdmin && profile?.role === "admin") {
      throw new AlreadyAdminError(email);
    }
    await sessionAuth.revokeSessions(uid);
    if (profile && profile.role !== "admin") {
      await users.setRole(uid, "admin");
    }
    return uid;
  };

  return { createSession, findSessionUser, endSession, grantAdmin };
};

export type AuthService = ReturnType<typeof createAuthService>;

export const getAuthService = (): AuthService =>
  createAuthService({
    sessionAuth: getSessionAuth(),
    users: createUsersRepository(getAdminFirestore()),
    now: () => new Date(),
  });
