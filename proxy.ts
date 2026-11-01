import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieName } from "@/lib/auth/session-cookie";
import { signInHref } from "@/lib/routes";

// An optimistic check only: it redirects visitors with no session cookie at
// all. Pages verify the cookie (and the admin claim) with requireUser and
// requireAdmin, which is the real authorization.
export const proxy = (request: NextRequest) => {
  if (request.cookies.has(sessionCookieName)) {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(
    new URL(signInHref(`${pathname}${search}`), request.url),
  );
};

export const config = {
  matcher: ["/portal/:path*", "/admin/:path*"],
};
