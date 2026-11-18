import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveDemoCredential } from "@/lib/auth/demo-credential";

const getCurrentUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser }));

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ uid: "grace-uid", isAdmin: false });
});

describe("resolveDemoCredential", () => {
  it("prefers the link token the request carries", async () => {
    expect(await resolveDemoCredential("token")).toEqual({
      kind: "link",
      token: "token",
    });
    expect(getCurrentUser).not.toHaveBeenCalled();
  });

  it("falls back to the verified session", async () => {
    expect(await resolveDemoCredential(undefined)).toEqual({
      kind: "account",
      uid: "grace-uid",
    });
  });

  it("finds nothing without a token or a session", async () => {
    getCurrentUser.mockResolvedValue(undefined);

    expect(await resolveDemoCredential(undefined)).toBeUndefined();
  });
});
