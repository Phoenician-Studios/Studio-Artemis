// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/services/auth-service";

const cookieStore = vi.hoisted(() => new Map<string, string>());
const findSessionUser = vi.hoisted(() =>
  vi.fn<(cookie: string) => Promise<SessionUser | undefined>>(),
);

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieStore.has(name) ? { value: cookieStore.get(name) } : undefined,
    has: (name: string) => cookieStore.has(name),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  notFound: () => {
    throw new Error("notFound");
  },
}));

vi.mock("next/server", () => ({ connection: async () => undefined }));

vi.mock("@/lib/services/auth-service", () => ({
  getAuthService: () => ({ findSessionUser }),
}));

const {
  getCurrentUser,
  hasSessionCookie,
  requireAdmin,
  requireUnverifiedUser,
  requireUser,
} = await import("@/lib/auth/current-user");

const client: SessionUser = {
  uid: "uid-1",
  email: "ada@example.com",
  name: "Ada Lovelace",
  isAdmin: false,
  emailVerified: true,
};

beforeEach(() => {
  cookieStore.clear();
  findSessionUser.mockReset();
});

describe("getCurrentUser", () => {
  it("returns undefined without a session cookie", async () => {
    await expect(getCurrentUser()).resolves.toBeUndefined();
    expect(findSessionUser).not.toHaveBeenCalled();
  });

  it("verifies the session cookie", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue(client);

    await expect(getCurrentUser()).resolves.toEqual(client);
    expect(findSessionUser).toHaveBeenCalledWith("cookie-value");
  });
});

describe("hasSessionCookie", () => {
  it("reports whether a session cookie is present", async () => {
    await expect(hasSessionCookie()).resolves.toBe(false);
    cookieStore.set("session", "cookie-value");
    await expect(hasSessionCookie()).resolves.toBe(true);
  });
});

describe("requireUser", () => {
  it("returns the signed-in user", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue(client);

    await expect(requireUser("/portal")).resolves.toEqual(client);
  });

  it("sends a signed-out visitor to sign in and back", async () => {
    await expect(requireUser("/portal/billing")).rejects.toThrow(
      "redirect:/sign-in?next=%2Fportal%2Fbilling",
    );
  });

  it("holds an unverified email at the verification page", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue({ ...client, emailVerified: false });

    await expect(requireUser("/portal/billing")).rejects.toThrow(
      "redirect:/verify-email?next=%2Fportal%2Fbilling",
    );
  });
});

describe("requireUnverifiedUser", () => {
  const unverifiedClient = { ...client, emailVerified: false };

  it("returns a client who still has to verify", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue(unverifiedClient);

    await expect(requireUnverifiedUser("/portal/billing")).resolves.toEqual(
      unverifiedClient,
    );
  });

  it("sends a signed-out visitor to sign in", async () => {
    await expect(requireUnverifiedUser("/portal/billing")).rejects.toThrow(
      "redirect:/sign-in?next=%2Fportal%2Fbilling",
    );
  });

  // Sessions are only minted for accounts with an email.
  it("treats a session without an email as signed out", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue({ ...unverifiedClient, email: null });

    await expect(requireUnverifiedUser("/portal")).rejects.toThrow(
      "redirect:/sign-in?next=%2Fportal",
    );
  });

  it("lets a verified client through", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue(client);

    await expect(requireUnverifiedUser("/portal/billing")).rejects.toThrow(
      "redirect:/portal/billing",
    );
  });

  it("never sends the visitor off the site", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue(client);

    await expect(requireUnverifiedUser("//evil.example.com")).rejects.toThrow(
      "redirect:/portal",
    );
  });
});

describe("requireAdmin", () => {
  it("returns an admin", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue({ ...client, isAdmin: true });

    await expect(requireAdmin("/admin")).resolves.toMatchObject({
      isAdmin: true,
    });
  });

  // Admins are granted by hand, and must never be locked out of the studio.
  it("lets an admin in before their email is verified", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue({
      ...client,
      isAdmin: true,
      emailVerified: false,
    });

    await expect(requireAdmin("/admin")).resolves.toMatchObject({
      isAdmin: true,
    });
  });

  it("hides admin pages from clients", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue(client);

    await expect(requireAdmin("/admin")).rejects.toThrow("notFound");
  });
});
