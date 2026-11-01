import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import {
  sessionCookieName,
  sessionCookieOptions,
} from "@/lib/auth/session-cookie";
import { getServerEnv } from "@/lib/env";
import {
  AuthenticationError,
  getAuthService,
} from "@/lib/services/auth-service";
import { createSessionSchema } from "@/lib/validation/auth";

const errorResponse = (status: number, message: string) =>
  NextResponse.json({ error: message }, { status });

const readJsonBody = async (request: NextRequest): Promise<unknown> => {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
};

// Revocation is best effort: an outage must not leave the visitor unable to
// sign out of this browser, so the cookie is cleared regardless.
const revokeSession = async (sessionCookie: string) => {
  try {
    await getAuthService().endSession(sessionCookie);
  } catch (error) {
    console.error("Failed to revoke the session on sign-out.", error);
  }
};

// Login CSRF: without the Origin check another site could post its own ID
// token here and sign a visitor into the attacker's account.
export const POST = async (request: NextRequest) => {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "Cross-site requests are not allowed.");
  }

  const body = createSessionSchema.safeParse(await readJsonBody(request));
  if (!body.success) {
    return errorResponse(400, "An ID token is required.");
  }

  let sessionCookie: string;
  try {
    sessionCookie = await getAuthService().createSession(body.data.idToken);
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return errorResponse(401, error.message);
    }
    throw error;
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(
    sessionCookieName,
    sessionCookie,
    sessionCookieOptions({ secure: getServerEnv().NODE_ENV === "production" }),
  );
  return response;
};

export const DELETE = async (request: NextRequest) => {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "Cross-site requests are not allowed.");
  }

  const sessionCookie = request.cookies.get(sessionCookieName)?.value;
  if (sessionCookie) {
    await revokeSession(sessionCookie);
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.delete(sessionCookieName);
  return response;
};
