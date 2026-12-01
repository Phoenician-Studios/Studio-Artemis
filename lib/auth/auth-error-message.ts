import { SessionRequestError } from "@/lib/auth/browser-session";
import { firebaseErrorCode } from "@/lib/auth/firebase-error-code";

const genericMessage = "Something went wrong. Please try again.";
const mismatchedCredentials = "That email and password don't match.";

// Firebase reports user-cancelled popups as errors; they need no message.
const silentCodes = new Set([
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
]);

const messagesByCode: Partial<Record<string, string>> = {
  "auth/invalid-credential": mismatchedCredentials,
  "auth/wrong-password": mismatchedCredentials,
  "auth/user-not-found": mismatchedCredentials,
  "auth/email-already-in-use":
    "An account with this email already exists. Sign in instead.",
  "auth/weak-password": "Choose a stronger password.",
  "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
  "auth/network-request-failed":
    "We couldn't reach the server. Check your connection and try again.",
  "auth/popup-blocked": "Allow pop-ups for this site to use Google.",
};

export const authErrorMessage = (error: unknown): string | undefined => {
  if (error instanceof SessionRequestError) {
    return "We couldn't sign you in. Please try again.";
  }

  const code = firebaseErrorCode(error);
  if (code && silentCodes.has(code)) {
    return undefined;
  }
  return (code ? messagesByCode[code] : undefined) ?? genericMessage;
};
