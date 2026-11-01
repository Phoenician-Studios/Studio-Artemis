import { describe, expect, it } from "vitest";
import { authErrorMessage } from "@/lib/auth/auth-error-message";
import { SessionRequestError } from "@/lib/auth/browser-session";

const firebaseError = (code: string) =>
  Object.assign(new Error(code), { code });

describe("authErrorMessage", () => {
  it.each([
    ["auth/invalid-credential", "That email and password don't match."],
    ["auth/wrong-password", "That email and password don't match."],
    ["auth/user-not-found", "That email and password don't match."],
    [
      "auth/email-already-in-use",
      "An account with this email already exists. Sign in instead.",
    ],
    ["auth/weak-password", "Choose a stronger password."],
    [
      "auth/too-many-requests",
      "Too many attempts. Wait a moment and try again.",
    ],
    [
      "auth/network-request-failed",
      "We couldn't reach the server. Check your connection and try again.",
    ],
    ["auth/popup-blocked", "Allow pop-ups for this site to use Google."],
  ])("explains %s", (code, message) => {
    expect(authErrorMessage(firebaseError(code))).toBe(message);
  });

  it.each(["auth/popup-closed-by-user", "auth/cancelled-popup-request"])(
    "stays quiet when the visitor closes the popup (%s)",
    (code) => {
      expect(authErrorMessage(firebaseError(code))).toBeUndefined();
    },
  );

  it("explains a refused session", () => {
    expect(authErrorMessage(new SessionRequestError(401))).toBe(
      "We couldn't sign you in. Please try again.",
    );
  });

  it("falls back to a generic message", () => {
    expect(authErrorMessage(new Error("boom"))).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
