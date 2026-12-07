import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { sessionCookieName } from "@/lib/auth/session-cookie";
import { resolveRedirectPath } from "@/lib/auth/redirect-path";
import { signInHref, verifyEmailHref } from "@/lib/routes";
import { getAuthService, type SessionUser } from "@/lib/services/auth-service";

const readSessionCookie = async (): Promise<string | undefined> =>
  (await cookies()).get(sessionCookieName)?.value;

// A cheap, unverified check for UI hints (Sign in vs Portal). Never use it to
// authorize anything; use getCurrentUser or requireUser for that.
export const hasSessionCookie = async (): Promise<boolean> =>
  (await cookies()).has(sessionCookieName);

// Cached per request so a layout and page can both ask without verifying twice.
export const getCurrentUser = cache(
  async (): Promise<SessionUser | undefined> => {
    const sessionCookie = await readSessionCookie();
    if (!sessionCookie) {
      return undefined;
    }
    // Verification reads the clock, which Cache Components only allows once
    // the render is explicitly bound to the request.
    await connection();
    return getAuthService().findSessionUser(sessionCookie);
  },
);

// Anyone can type any address into sign-up, so a client proves they own it
// before the portal opens. Admins are granted by hand and never held back.
export const needsEmailVerification = ({
  emailVerified,
  isAdmin,
}: SessionUser): boolean => !emailVerified && !isAdmin;

// Layouts don't re-render on client navigation, so every protected page calls
// this itself rather than relying on its layout or the proxy.
export const requireUser = async (returnTo: string): Promise<SessionUser> => {
  const user = await getCurrentUser();
  if (!user) {
    redirect(signInHref(returnTo));
  }
  if (needsEmailVerification(user)) {
    redirect(verifyEmailHref(returnTo));
  }
  return user;
};

type UnverifiedUser = SessionUser & { email: string };

// For the verification page: anyone who no longer needs it goes on to `next`,
// which is checked here because it comes straight from the query string.
export const requireUnverifiedUser = async (
  next: string | undefined,
): Promise<UnverifiedUser> => {
  const destination = resolveRedirectPath(next);
  const user = await getCurrentUser();
  // Sessions are only minted for accounts with an email, so one without is
  // treated as signed out rather than sent back and forth.
  if (!user?.email) {
    redirect(signInHref(destination));
  }
  if (!needsEmailVerification(user)) {
    redirect(destination);
  }
  return { ...user, email: user.email };
};

// A 404 rather than a 403 so admin pages don't advertise that they exist.
export const requireAdmin = async (returnTo: string): Promise<SessionUser> => {
  const user = await requireUser(returnTo);
  if (!user.isAdmin) {
    notFound();
  }
  return user;
};
