import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { sessionCookieName } from "@/lib/auth/session-cookie";
import { signInHref } from "@/lib/routes";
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

// Layouts don't re-render on client navigation, so every protected page calls
// this itself rather than relying on its layout or the proxy.
export const requireUser = async (returnTo: string): Promise<SessionUser> => {
  const user = await getCurrentUser();
  if (!user) {
    redirect(signInHref(returnTo));
  }
  return user;
};

// A 404 rather than a 403 so admin pages don't advertise that they exist.
export const requireAdmin = async (returnTo: string): Promise<SessionUser> => {
  const user = await requireUser(returnTo);
  if (!user.isAdmin) {
    notFound();
  }
  return user;
};
