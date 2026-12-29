import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/services/auth-service";
import { DemoRequestRateLimitError } from "@/lib/services/demo-access-errors";
import { submitDemoAccessRequest } from "./actions";

const requestAccess = vi.hoisted(() => vi.fn());
const getCurrentUser = vi.hoisted(() =>
  vi.fn<() => Promise<SessionUser | undefined>>(),
);

const isBotRequest = vi.hoisted(() => vi.fn<() => Promise<boolean>>());

vi.mock("@/lib/security/is-bot-request", () => ({ isBotRequest }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser }));
vi.mock("@/lib/services/demo-access-service", () => ({
  getDemoAccessService: () => ({ requestAccess }),
}));

const input = {
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "",
  channels: ["chat"],
  note: "",
  honeypot: "",
};

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue(undefined);
  requestAccess.mockResolvedValue(undefined);
  isBotRequest.mockResolvedValue(false);
});

describe("submitDemoAccessRequest", () => {
  it("sends a guest's request with the client IP", async () => {
    expect(await submitDemoAccessRequest(input)).toEqual({
      status: "success",
    });
    expect(requestAccess).toHaveBeenCalledWith({
      submission: {
        name: "Grace Hopper",
        email: "grace@example.com",
        channels: ["chat"],
        honeypot: "",
      },
      account: undefined,
      clientKey: "203.0.113.7",
    });
  });

  it("attaches the signed-in requester's account", async () => {
    getCurrentUser.mockResolvedValue({
      uid: "uid-1",
      email: "grace@example.com",
      name: "Grace",
      isAdmin: false,
      emailVerified: true,
    });

    await submitDemoAccessRequest(input);

    expect(requestAccess).toHaveBeenCalledWith(
      expect.objectContaining({
        account: { uid: "uid-1", email: "grace@example.com" },
      }),
    );
  });

  it("rejects input that doesn't parse, before saving anything", async () => {
    expect(
      await submitDemoAccessRequest({ ...input, channels: [] }),
    ).toMatchObject({ status: "error" });
    expect(await submitDemoAccessRequest("nope")).toMatchObject({
      status: "error",
    });
    expect(requestAccess).not.toHaveBeenCalled();
  });

  it("refuses a bot before saving anything, with another way to write", async () => {
    isBotRequest.mockResolvedValue(true);

    expect(await submitDemoAccessRequest(input)).toEqual({
      status: "error",
      message: expect.stringMatching(/or email/),
    });
    expect(requestAccess).not.toHaveBeenCalled();
  });

  it("asks a client that sent too many requests to wait", async () => {
    requestAccess.mockRejectedValue(new DemoRequestRateLimitError());

    expect(await submitDemoAccessRequest(input)).toEqual({
      status: "error",
      message: expect.stringMatching(/wait a few minutes/),
    });
  });

  it("shows a generic message when saving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    requestAccess.mockRejectedValue(new Error("UNAVAILABLE"));

    expect(await submitDemoAccessRequest(input)).toEqual({
      status: "error",
      message: expect.stringMatching(/try again/),
    });
  });
});
