// Shared by the session route, the proxy and server helpers. Kept free of
// server-only imports because the proxy reads the cookie name.
export const sessionCookieName = "session";

// Firebase allows session cookies between 5 minutes and 2 weeks.
export const sessionDurationMs = 5 * 24 * 60 * 60 * 1000;

export const sessionCookieOptions = ({ secure }: { secure: boolean }) =>
  ({
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: sessionDurationMs / 1000,
  }) as const;
