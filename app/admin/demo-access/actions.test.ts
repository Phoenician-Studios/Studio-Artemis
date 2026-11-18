// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DemoAccountNotFoundError,
  DemoGrantNotFoundError,
  DemoRequestNotFoundError,
  DemoRequestNotPendingError,
} from "@/lib/services/demo-access-errors";
import {
  buildDemoAccessRequest,
  buildDemoGrant,
} from "@/tests/support/demo-access-fixtures";
import {
  createDemoLink,
  declineDemoRequest,
  revokeDemoGrant,
  unlockDemoOnAccount,
} from "./actions";

const demoAccess = vi.hoisted(() => ({
  grantToAccount: vi.fn(),
  grantByLink: vi.fn(),
  decline: vi.fn(),
  revoke: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/demo-access-service", () => ({
  getDemoAccessService: () => demoAccess,
}));

const request = buildDemoAccessRequest();
const form = { expiresInDays: "7", minutesBudget: "30" };
const notAdmin = new Error("NEXT_HTTP_ERROR_FALLBACK;404");

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  demoAccess.grantToAccount.mockResolvedValue({
    grant: buildDemoGrant(),
    request,
  });
  demoAccess.grantByLink.mockResolvedValue({
    grant: buildDemoGrant({ mode: "link", uid: undefined }),
    request,
    url: "https://studioartemis.io/demo/abc",
  });
});

describe("unlockDemoOnAccount", () => {
  it("unlocks the demo with the admin's expiry and budget", async () => {
    expect(await unlockDemoOnAccount("request-1", form)).toEqual({
      status: "success",
      kind: "account",
      email: "grace@example.com",
    });
    expect(demoAccess.grantToAccount).toHaveBeenCalledWith({
      requestId: "request-1",
      options: { expiresInDays: 7, minutesBudget: 30 },
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("says clearly when no account uses the request's email", async () => {
    demoAccess.grantToAccount.mockRejectedValue(
      new DemoAccountNotFoundError("grace@example.com"),
    );

    expect(await unlockDemoOnAccount("request-1", form)).toEqual({
      status: "error",
      message:
        "No account uses grace@example.com yet. Create a link instead, or ask them to sign up first.",
    });
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(notAdmin);

    await expect(unlockDemoOnAccount("request-1", form)).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/demo-access");
    expect(demoAccess.grantToAccount).not.toHaveBeenCalled();
  });

  it("explains a bad number before granting anything", async () => {
    expect(
      await unlockDemoOnAccount("request-1", { ...form, expiresInDays: "0" }),
    ).toEqual({
      status: "error",
      message: "Enter a number of days from 1 to 90.",
    });
    expect(await unlockDemoOnAccount("a/b", form)).toMatchObject({
      status: "error",
    });
    expect(demoAccess.grantToAccount).not.toHaveBeenCalled();
  });
});

describe("createDemoLink", () => {
  it("returns the link once, with an email ready to send", async () => {
    const result = await createDemoLink("request-1", form);

    expect(result).toEqual({
      status: "success",
      kind: "link",
      url: "https://studioartemis.io/demo/abc",
      mailtoHref: expect.stringMatching(/^mailto:grace%40example\.com\?/),
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("explains that the request no longer exists", async () => {
    demoAccess.grantByLink.mockRejectedValue(
      new DemoRequestNotFoundError("request-1"),
    );

    expect(await createDemoLink("request-1", form)).toEqual({
      status: "error",
      message: "This request no longer exists.",
    });
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(notAdmin);

    await expect(createDemoLink("request-1", form)).rejects.toThrow("404");
    expect(demoAccess.grantByLink).not.toHaveBeenCalled();
  });
});

describe("declineDemoRequest", () => {
  it("declines the request", async () => {
    expect(await declineDemoRequest("request-1")).toEqual({
      status: "success",
    });
    expect(demoAccess.decline).toHaveBeenCalledWith("request-1");
    expect(refresh).toHaveBeenCalled();
  });

  it("explains a request that was already answered", async () => {
    demoAccess.decline.mockRejectedValue(
      new DemoRequestNotPendingError("request-1"),
    );

    expect(await declineDemoRequest("request-1")).toEqual({
      status: "error",
      message: "This request was already answered.",
    });
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(notAdmin);

    await expect(declineDemoRequest("request-1")).rejects.toThrow("404");
    expect(demoAccess.decline).not.toHaveBeenCalled();
  });
});

describe("revokeDemoGrant", () => {
  it("revokes the grant", async () => {
    expect(await revokeDemoGrant("grant-1")).toEqual({ status: "success" });
    expect(demoAccess.revoke).toHaveBeenCalledWith("grant-1");
    expect(refresh).toHaveBeenCalled();
  });

  it("explains a grant that no longer exists", async () => {
    demoAccess.revoke.mockRejectedValue(new DemoGrantNotFoundError("grant-1"));

    expect(await revokeDemoGrant("grant-1")).toEqual({
      status: "error",
      message: "This access no longer exists.",
    });
  });

  it("shows a generic message when saving fails", async () => {
    demoAccess.revoke.mockRejectedValue(new Error("UNAVAILABLE"));

    expect(await revokeDemoGrant("grant-1")).toEqual({
      status: "error",
      message: "We couldn't save that. Please try again.",
    });
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(notAdmin);

    await expect(revokeDemoGrant("grant-1")).rejects.toThrow("404");
    expect(demoAccess.revoke).not.toHaveBeenCalled();
  });
});
