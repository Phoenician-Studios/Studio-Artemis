// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ name: "auth" }));
const user = vi.hoisted(() => ({
  getIdToken: vi.fn(async (forceRefresh?: boolean) =>
    forceRefresh ? "fresh-token" : "token",
  ),
}));

vi.mock("@/lib/firebase/client", () => ({ getClientAuth: () => auth }));

vi.mock("firebase/auth", () => ({
  inMemoryPersistence: { type: "NONE" },
  setPersistence: vi.fn(async () => undefined),
  signInWithEmailAndPassword: vi.fn(async () => ({ user })),
  createUserWithEmailAndPassword: vi.fn(async () => ({ user })),
  signInWithPopup: vi.fn(async () => ({ user })),
  updateProfile: vi.fn(async () => undefined),
  sendEmailVerification: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
  GoogleAuthProvider: class GoogleAuthProvider {},
}));

const firebaseAuth = await import("firebase/auth");
const {
  getGoogleIdToken,
  getNewAccountIdToken,
  getPasswordIdToken,
  sendPasswordReset,
  sendVerificationEmail,
} = await import("@/lib/firebase/client-auth");

const portalUrl = { url: "http://localhost:3000/portal" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("client auth", () => {
  it("signs in with email and password and returns an ID token", async () => {
    await expect(
      getPasswordIdToken({ email: "ada@example.com", password: "secret" }),
    ).resolves.toBe("token");

    expect(firebaseAuth.setPersistence).toHaveBeenCalledWith(auth, {
      type: "NONE",
    });
    expect(firebaseAuth.signInWithEmailAndPassword).toHaveBeenCalledWith(
      auth,
      "ada@example.com",
      "secret",
    );
  });

  // The session cookie is the only session, so the SDK must not keep one.
  it("signs the SDK out once it has the token", async () => {
    await getPasswordIdToken({ email: "ada@example.com", password: "secret" });

    expect(firebaseAuth.signOut).toHaveBeenCalledWith(auth);
  });

  it("creates an account with a display name and a refreshed token", async () => {
    await expect(
      getNewAccountIdToken({
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "correct horse",
      }),
    ).resolves.toBe("fresh-token");

    expect(firebaseAuth.createUserWithEmailAndPassword).toHaveBeenCalledWith(
      auth,
      "ada@example.com",
      "correct horse",
    );
    expect(firebaseAuth.updateProfile).toHaveBeenCalledWith(user, {
      displayName: "Ada Lovelace",
    });
  });

  it("emails a new account a link to verify its address", async () => {
    await getNewAccountIdToken({
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct horse",
    });

    expect(firebaseAuth.sendEmailVerification).toHaveBeenCalledWith(
      user,
      portalUrl,
    );
  });

  // The account exists by then, so failing here would leave the visitor
  // stuck: retrying says the email is taken. They can ask for a new link.
  it("still signs a new account in when the email can't be sent", async () => {
    vi.mocked(firebaseAuth.sendEmailVerification).mockRejectedValueOnce(
      Object.assign(new Error("slow down"), { code: "auth/too-many-requests" }),
    );

    await expect(
      getNewAccountIdToken({
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "correct horse",
      }),
    ).resolves.toBe("fresh-token");
  });

  it("resends the verification link after checking the password", async () => {
    await sendVerificationEmail({
      email: "ada@example.com",
      password: "correct horse",
    });

    expect(firebaseAuth.signInWithEmailAndPassword).toHaveBeenCalledWith(
      auth,
      "ada@example.com",
      "correct horse",
    );
    expect(firebaseAuth.sendEmailVerification).toHaveBeenCalledWith(
      user,
      portalUrl,
    );
    expect(firebaseAuth.signOut).toHaveBeenCalledWith(auth);
  });

  it("signs the SDK out even when the resend fails", async () => {
    vi.mocked(firebaseAuth.sendEmailVerification).mockRejectedValueOnce(
      new Error("offline"),
    );

    await expect(
      sendVerificationEmail({
        email: "ada@example.com",
        password: "correct horse",
      }),
    ).rejects.toThrow("offline");
    expect(firebaseAuth.signOut).toHaveBeenCalledWith(auth);
  });

  it("signs in with a Google popup", async () => {
    await expect(getGoogleIdToken()).resolves.toBe("token");

    expect(firebaseAuth.signInWithPopup).toHaveBeenCalledWith(
      auth,
      expect.any(firebaseAuth.GoogleAuthProvider),
    );
  });

  it("asks Firebase to email a password reset link", async () => {
    await sendPasswordReset("ada@example.com");

    expect(firebaseAuth.sendPasswordResetEmail).toHaveBeenCalledWith(
      auth,
      "ada@example.com",
    );
  });
});
