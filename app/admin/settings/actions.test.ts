// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AccountNotFoundError,
  AlreadyAdminError,
} from "@/lib/services/auth-service";
import { grantAdminAccess } from "./actions";

const auth = vi.hoisted(() => ({ grantAdmin: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/auth-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/auth-service")>()),
  getAuthService: () => auth,
}));

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  auth.grantAdmin.mockResolvedValue("grace-uid");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("grantAdminAccess", () => {
  it("grants admin to the account with that email", async () => {
    expect(await grantAdminAccess({ email: " Grace@Example.com" })).toEqual({
      status: "success",
      email: "grace@example.com",
    });
    expect(auth.grantAdmin).toHaveBeenCalledWith("grace@example.com");
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(
      grantAdminAccess({ email: "grace@example.com" }),
    ).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/settings");
    expect(auth.grantAdmin).not.toHaveBeenCalled();
  });

  it("rejects an invalid email before granting anything", async () => {
    expect(await grantAdminAccess({ email: "grace" })).toEqual({
      status: "error",
      message: "Enter a valid email address.",
    });
    expect(auth.grantAdmin).not.toHaveBeenCalled();
  });

  it("says when no account uses the email", async () => {
    auth.grantAdmin.mockRejectedValue(
      new AccountNotFoundError("grace@example.com"),
    );

    expect(await grantAdminAccess({ email: "grace@example.com" })).toEqual({
      status: "error",
      message:
        "No account uses grace@example.com yet. Ask them to sign up first.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("says when the account is already an admin", async () => {
    auth.grantAdmin.mockRejectedValue(
      new AlreadyAdminError("grace@example.com"),
    );

    expect(await grantAdminAccess({ email: "grace@example.com" })).toEqual({
      status: "error",
      message: "grace@example.com is already an admin.",
    });
  });

  it("hides unexpected failures behind a retry message", async () => {
    auth.grantAdmin.mockRejectedValue(new Error("network down"));

    expect(await grantAdminAccess({ email: "grace@example.com" })).toEqual({
      status: "error",
      message: "We couldn't save that. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
  });
});
