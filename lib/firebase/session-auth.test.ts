// @vitest-environment node
import type { DecodedIdToken } from "firebase-admin/auth";
import { describe, expect, it, vi } from "vitest";
import { createSessionAuth, type AdminAuth } from "@/lib/firebase/session-auth";

const decodedToken = (overrides: Partial<DecodedIdToken> = {}) =>
  ({
    aud: "demo-studio-artemis",
    auth_time: 1_700_000_000,
    exp: 1_700_003_600,
    iat: 1_700_000_000,
    iss: "https://securetoken.google.com/demo-studio-artemis",
    sub: "uid-1",
    uid: "uid-1",
    email: "ada@example.com",
    name: "Ada Lovelace",
    firebase: { identities: {}, sign_in_provider: "password" },
    ...overrides,
  }) satisfies DecodedIdToken;

const authError = (code: string) =>
  Object.assign(new Error(code), { code: `auth/${code}` });

const fakeAdminAuth = (overrides: Partial<AdminAuth> = {}): AdminAuth => ({
  verifyIdToken: vi.fn(async () => decodedToken()),
  createSessionCookie: vi.fn(async () => "session-cookie"),
  verifySessionCookie: vi.fn(async () => decodedToken()),
  revokeRefreshTokens: vi.fn(async () => undefined),
  getUserByEmail: vi.fn(async () => ({
    uid: "uid-1",
    customClaims: { beta: true },
  })),
  setCustomUserClaims: vi.fn(async () => undefined),
  getUser: vi.fn(async () => ({ emailVerified: true })),
  ...overrides,
});

const expectedIdentity = {
  uid: "uid-1",
  email: "ada@example.com",
  name: "Ada Lovelace",
  isAdmin: false,
  emailVerified: false,
  authTime: new Date(1_700_000_000_000),
};

describe("createSessionAuth", () => {
  it("maps a verified ID token to an identity", async () => {
    const sessionAuth = createSessionAuth(fakeAdminAuth());

    await expect(sessionAuth.verifyIdToken("id-token")).resolves.toEqual(
      expectedIdentity,
    );
  });

  it("reads the admin claim and tolerates missing profile fields", async () => {
    const adminAuth = fakeAdminAuth({
      verifySessionCookie: vi.fn(async () =>
        decodedToken({ admin: true, email: undefined, name: undefined }),
      ),
    });

    await expect(
      createSessionAuth(adminAuth).verifySessionCookie("cookie"),
    ).resolves.toEqual({
      ...expectedIdentity,
      email: null,
      name: null,
      isAdmin: true,
    });
  });

  it("reads whether the email was verified when the token was issued", async () => {
    const adminAuth = fakeAdminAuth({
      verifyIdToken: vi.fn(async () => decodedToken({ email_verified: true })),
    });

    await expect(
      createSessionAuth(adminAuth).verifyIdToken("id-token"),
    ).resolves.toEqual({ ...expectedIdentity, emailVerified: true });
  });

  it("looks up whether the email is verified now", async () => {
    const adminAuth = fakeAdminAuth();

    await expect(
      createSessionAuth(adminAuth).isEmailVerified("uid-1"),
    ).resolves.toBe(true);
    expect(adminAuth.getUser).toHaveBeenCalledWith("uid-1");
  });

  it("checks revocation when verifying a session cookie", async () => {
    const adminAuth = fakeAdminAuth();

    await createSessionAuth(adminAuth).verifySessionCookie("cookie");

    expect(adminAuth.verifySessionCookie).toHaveBeenCalledWith("cookie", true);
  });

  it.each([
    "session-cookie-expired",
    "session-cookie-revoked",
    "argument-error",
    "user-disabled",
    "user-not-found",
  ])("treats %s as no session", async (code) => {
    const adminAuth = fakeAdminAuth({
      verifySessionCookie: vi.fn(async () => {
        throw authError(code);
      }),
    });

    await expect(
      createSessionAuth(adminAuth).verifySessionCookie("cookie"),
    ).resolves.toBeUndefined();
  });

  it("treats an expired or malformed ID token as no identity", async () => {
    const adminAuth = fakeAdminAuth({
      verifyIdToken: vi.fn(async () => {
        throw authError("id-token-expired");
      }),
    });

    await expect(
      createSessionAuth(adminAuth).verifyIdToken("id-token"),
    ).resolves.toBeUndefined();
  });

  it("rethrows failures that are not about the token", async () => {
    const outage = new Error("network down");
    const adminAuth = fakeAdminAuth({
      verifySessionCookie: vi.fn(async () => {
        throw outage;
      }),
    });

    await expect(
      createSessionAuth(adminAuth).verifySessionCookie("cookie"),
    ).rejects.toBe(outage);
  });

  it("creates a session cookie for the given duration", async () => {
    const adminAuth = fakeAdminAuth();

    await expect(
      createSessionAuth(adminAuth).createSessionCookie("id-token", 60_000),
    ).resolves.toBe("session-cookie");
    expect(adminAuth.createSessionCookie).toHaveBeenCalledWith("id-token", {
      expiresIn: 60_000,
    });
  });

  it("revokes a user's sessions", async () => {
    const adminAuth = fakeAdminAuth();

    await createSessionAuth(adminAuth).revokeSessions("uid-1");

    expect(adminAuth.revokeRefreshTokens).toHaveBeenCalledWith("uid-1");
  });

  it("grants the admin claim without dropping existing claims", async () => {
    const adminAuth = fakeAdminAuth();

    await expect(
      createSessionAuth(adminAuth).grantAdminClaim("ada@example.com"),
    ).resolves.toEqual({ uid: "uid-1", alreadyAdmin: false });
    expect(adminAuth.setCustomUserClaims).toHaveBeenCalledWith("uid-1", {
      beta: true,
      admin: true,
    });
  });

  it("leaves an admin's claims alone", async () => {
    const adminAuth = fakeAdminAuth({
      getUserByEmail: vi.fn(async () => ({
        uid: "uid-1",
        customClaims: { admin: true },
      })),
    });

    await expect(
      createSessionAuth(adminAuth).grantAdminClaim("ada@example.com"),
    ).resolves.toEqual({ uid: "uid-1", alreadyAdmin: true });
    expect(adminAuth.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("finds no one to grant when no account uses the email", async () => {
    const adminAuth = fakeAdminAuth({
      getUserByEmail: vi.fn(async () => {
        throw authError("user-not-found");
      }),
    });

    await expect(
      createSessionAuth(adminAuth).grantAdminClaim("ada@example.com"),
    ).resolves.toBeUndefined();
  });

  it("still throws when looking up the account fails", async () => {
    const adminAuth = fakeAdminAuth({
      getUserByEmail: vi.fn(async () => {
        throw authError("internal-error");
      }),
    });

    await expect(
      createSessionAuth(adminAuth).grantAdminClaim("ada@example.com"),
    ).rejects.toThrow("internal-error");
  });
});
