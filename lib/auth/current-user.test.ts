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

const { getCurrentUser, hasSessionCookie, requireAdmin, requireUser } =
  await import("@/lib/auth/current-user");

const client: SessionUser = {
  uid: "uid-1",
  email: "ada@example.com",
  name: "Ada Lovelace",
  isAdmin: false,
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
});

describe("requireAdmin", () => {
  it("returns an admin", async () => {
    cookieStore.set("session", "cookie-value");
    findSessionUser.mockResolvedValue({ ...client, isAdmin: true });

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
