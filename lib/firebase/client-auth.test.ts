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
} = await import("@/lib/firebase/client-auth");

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
