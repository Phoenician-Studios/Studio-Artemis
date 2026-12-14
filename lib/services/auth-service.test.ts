// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type {
  SessionAuth,
  VerifiedIdentity,
} from "@/lib/firebase/session-auth";
import type { UsersRepository } from "@/lib/repositories/users-repository";
import {
  AccountNotFoundError,
  AlreadyAdminError,
  AuthenticationError,
  createAuthService,
} from "@/lib/services/auth-service";
import type { User } from "@/lib/types/models";

const now = new Date("2026-11-01T12:00:00Z");

const identity = (
  overrides: Partial<VerifiedIdentity> = {},
): VerifiedIdentity => ({
  uid: "uid-1",
  email: "ada@example.com",
  name: "Ada Lovelace",
  isAdmin: false,
  emailVerified: true,
  authTime: new Date(now.getTime() - 60_000),
  ...overrides,
});

const existingUser: User = {
  id: "uid-1",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: "cus_123",
  createdAt: new Date("2026-01-01T00:00:00Z"),
};

const setup = ({
  sessionAuth = {},
  storedUser,
}: {
  sessionAuth?: Partial<SessionAuth>;
  storedUser?: User;
} = {}) => {
  const fakeSessionAuth: SessionAuth = {
    verifyIdToken: vi.fn(async () => identity()),
    verifySessionCookie: vi.fn(async () => identity()),
    createSessionCookie: vi.fn(async () => "session-cookie"),
    revokeSessions: vi.fn(async () => undefined),
    grantAdminClaim: vi.fn(async () => ({ uid: "uid-1", alreadyAdmin: false })),
    isEmailVerified: vi.fn(async () => false),
    ...sessionAuth,
  };
  const users: Pick<UsersRepository, "findById" | "save" | "setRole"> = {
    findById: vi.fn(async () => storedUser),
    save: vi.fn(async () => undefined),
    setRole: vi.fn(async () => undefined),
  };
  const service = createAuthService({
    sessionAuth: fakeSessionAuth,
    users,
    now: () => now,
  });

  return { service, sessionAuth: fakeSessionAuth, users };
};

describe("createSession", () => {
  it("exchanges a fresh ID token for a five day session cookie", async () => {
    const { service, sessionAuth } = setup({ storedUser: existingUser });

    await expect(service.createSession("id-token")).resolves.toBe(
      "session-cookie",
    );
    expect(sessionAuth.createSessionCookie).toHaveBeenCalledWith(
      "id-token",
      5 * 24 * 60 * 60 * 1000,
    );
  });

  it("creates the user profile on first sign-in", async () => {
    const { service, users } = setup();

    await service.createSession("id-token");

    expect(users.save).toHaveBeenCalledWith({
      id: "uid-1",
      email: "ada@example.com",
      displayName: "Ada Lovelace",
      role: "client",
      stripeCustomerId: null,
      createdAt: now,
    });
  });

  it("leaves an up to date profile alone", async () => {
    const { service, users } = setup({ storedUser: existingUser });

    await service.createSession("id-token");

    expect(users.save).not.toHaveBeenCalled();
  });

  it("mirrors a changed admin claim onto the profile", async () => {
    const { service, users } = setup({
      storedUser: existingUser,
      sessionAuth: {
        verifyIdToken: vi.fn(async () => identity({ isAdmin: true })),
      },
    });

    await service.createSession("id-token");

    // A field update, so billing fields written meanwhile survive.
    expect(users.setRole).toHaveBeenCalledWith(existingUser.id, "admin");
    expect(users.save).not.toHaveBeenCalled();
  });

  it("rejects an invalid ID token", async () => {
    const { service, sessionAuth } = setup({
      sessionAuth: { verifyIdToken: vi.fn(async () => undefined) },
    });

    await expect(service.createSession("bad")).rejects.toBeInstanceOf(
      AuthenticationError,
    );
    expect(sessionAuth.createSessionCookie).not.toHaveBeenCalled();
  });

  // A stolen ID token is only good for a short window, as Firebase advises.
  it("rejects a sign-in older than five minutes", async () => {
    const { service } = setup({
      sessionAuth: {
        verifyIdToken: vi.fn(async () =>
          identity({ authTime: new Date(now.getTime() - 5 * 60_000 - 1) }),
        ),
      },
    });

    await expect(service.createSession("old")).rejects.toBeInstanceOf(
      AuthenticationError,
    );
  });

  it("rejects an account without an email address", async () => {
    const { service, users } = setup({
      sessionAuth: {
        verifyIdToken: vi.fn(async () => identity({ email: null })),
      },
    });

    await expect(service.createSession("id-token")).rejects.toBeInstanceOf(
      AuthenticationError,
    );
    expect(users.save).not.toHaveBeenCalled();
  });
});

describe("findSessionUser", () => {
  it("returns the signed-in user for a valid cookie", async () => {
    const { service } = setup();

    await expect(service.findSessionUser("cookie")).resolves.toEqual({
      uid: "uid-1",
      email: "ada@example.com",
      name: "Ada Lovelace",
      isAdmin: false,
      emailVerified: true,
    });
  });

  it("trusts a cookie that was minted after the email was verified", async () => {
    const { service, sessionAuth } = setup();

    await service.findSessionUser("cookie");

    expect(sessionAuth.isEmailVerified).not.toHaveBeenCalled();
  });

  // The cookie keeps the claim it was minted with, so a link clicked after
  // signing up only shows up in the account itself.
  it.each([true, false])(
    "asks the account when the cookie predates verification (verified now: %s)",
    async (verifiedNow) => {
      const { service, sessionAuth } = setup({
        sessionAuth: {
          verifySessionCookie: vi.fn(async () =>
            identity({ emailVerified: false }),
          ),
          isEmailVerified: vi.fn(async () => verifiedNow),
        },
      });

      await expect(service.findSessionUser("cookie")).resolves.toMatchObject({
        emailVerified: verifiedNow,
      });
      expect(sessionAuth.isEmailVerified).toHaveBeenCalledWith("uid-1");
    },
  );

  it("returns undefined for an invalid cookie", async () => {
    const { service } = setup({
      sessionAuth: { verifySessionCookie: vi.fn(async () => undefined) },
    });

    await expect(service.findSessionUser("cookie")).resolves.toBeUndefined();
  });
});

describe("endSession", () => {
  it("revokes the user's sessions", async () => {
    const { service, sessionAuth } = setup();

    await service.endSession("cookie");

    expect(sessionAuth.revokeSessions).toHaveBeenCalledWith("uid-1");
  });

  it("does nothing for a cookie that is already invalid", async () => {
    const { service, sessionAuth } = setup({
      sessionAuth: { verifySessionCookie: vi.fn(async () => undefined) },
    });

    await service.endSession("cookie");

    expect(sessionAuth.revokeSessions).not.toHaveBeenCalled();
  });
});

const alreadyClaimed = vi.fn(async () => ({
  uid: "uid-1",
  alreadyAdmin: true,
}));

describe("grantAdmin", () => {
  it("sets the claim, mirrors the role and ends existing sessions", async () => {
    const { service, sessionAuth, users } = setup({ storedUser: existingUser });

    await expect(service.grantAdmin("ada@example.com")).resolves.toBe("uid-1");

    expect(sessionAuth.grantAdminClaim).toHaveBeenCalledWith("ada@example.com");
    expect(users.setRole).toHaveBeenCalledWith(existingUser.id, "admin");
    expect(sessionAuth.revokeSessions).toHaveBeenCalledWith("uid-1");
  });

  it("skips the profile when the user has never signed in", async () => {
    const { service, users } = setup();

    await service.grantAdmin("ada@example.com");

    expect(users.setRole).not.toHaveBeenCalled();
  });

  it("refuses an email no account uses", async () => {
    const { service, sessionAuth } = setup({
      sessionAuth: { grantAdminClaim: vi.fn(async () => undefined) },
    });

    await expect(service.grantAdmin("ada@example.com")).rejects.toBeInstanceOf(
      AccountNotFoundError,
    );
    expect(sessionAuth.revokeSessions).not.toHaveBeenCalled();
  });

  // Revoking would sign an admin out for nothing.
  it("refuses an existing admin without ending their sessions", async () => {
    const { service, sessionAuth, users } = setup({
      sessionAuth: { grantAdminClaim: alreadyClaimed },
      storedUser: { ...existingUser, role: "admin" },
    });

    await expect(service.grantAdmin("ada@example.com")).rejects.toBeInstanceOf(
      AlreadyAdminError,
    );
    expect(sessionAuth.revokeSessions).not.toHaveBeenCalled();
    expect(users.setRole).not.toHaveBeenCalled();
  });

  it("finishes a grant that saved the claim but failed after", async () => {
    const { service, sessionAuth, users } = setup({
      sessionAuth: { grantAdminClaim: alreadyClaimed },
      storedUser: existingUser,
    });

    await expect(service.grantAdmin("ada@example.com")).resolves.toBe("uid-1");
    expect(sessionAuth.revokeSessions).toHaveBeenCalledWith("uid-1");
    expect(users.setRole).toHaveBeenCalledWith("uid-1", "admin");
  });

  // The profile role marks a finished grant, so it is set last.
  it("leaves the profile as a client when ending sessions fails", async () => {
    const { service, users } = setup({
      sessionAuth: {
        revokeSessions: vi.fn(async () => {
          throw new Error("network down");
        }),
      },
      storedUser: existingUser,
    });

    await expect(service.grantAdmin("ada@example.com")).rejects.toThrow(
      "network down",
    );
    expect(users.setRole).not.toHaveBeenCalled();
  });
});
