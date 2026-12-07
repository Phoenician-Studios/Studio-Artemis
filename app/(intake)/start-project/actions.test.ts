import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/services/auth-service";
import { RateLimitExceededError } from "@/lib/services/project-request-service";
import { submitProjectRequest } from "./actions";

const submit = vi.fn();
const getCurrentUser = vi.hoisted(() =>
  vi.fn<() => Promise<SessionUser | undefined>>(),
);

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));

vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser }));

vi.mock("@/lib/services/project-request-service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/services/project-request-service")
  >()),
  getProjectRequestService: () => ({ submit }),
}));

const input = {
  services: ["website"],
  budget: "under-1k",
  timeline: "asap",
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Navy",
  website: "",
  problem: "We need a landing page.",
  honeypot: "",
};

beforeEach(() => {
  submit.mockReset();
  getCurrentUser.mockReset();
  getCurrentUser.mockResolvedValue(undefined);
});

describe("submitProjectRequest", () => {
  it("attaches the signed-in client's uid", async () => {
    submit.mockResolvedValue(undefined);
    getCurrentUser.mockResolvedValue({
      uid: "uid-1",
      email: "grace@example.com",
      name: "Grace Hopper",
      isAdmin: false,
      emailVerified: true,
    });

    const result = await submitProjectRequest(input);

    expect(result).toEqual({ status: "success" });
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "uid-1" }),
    );
  });

  it("passes the parsed submission, no uid for a guest, and the client IP", async () => {
    submit.mockResolvedValue(undefined);

    const result = await submitProjectRequest(input);

    expect(result).toEqual({ status: "success" });
    expect(submit).toHaveBeenCalledWith({
      submission: { ...input, website: undefined },
      uid: null,
      clientKey: "203.0.113.7",
    });
  });

  it("rejects invalid input without calling the service", async () => {
    const result = await submitProjectRequest({ ...input, email: "nope" });

    expect(result).toEqual({
      status: "error",
      message: "Some answers look incomplete. Check the form and try again.",
    });
    expect(submit).not.toHaveBeenCalled();
  });

  it("tells a rate limited sender to wait", async () => {
    submit.mockRejectedValue(new RateLimitExceededError());

    const result = await submitProjectRequest(input);

    expect(result).toEqual({
      status: "error",
      message:
        "You've sent several requests in a short time. Please wait a few minutes and try again.",
    });
  });

  it("logs unexpected failures and offers email instead", async () => {
    const failure = new Error("Firestore is down");
    submit.mockRejectedValue(failure);
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await submitProjectRequest(input);

    expect(result).toEqual({
      status: "error",
      message:
        "We couldn't send your request. Please try again or email hello@studioartemis.io.",
    });
    expect(logError).toHaveBeenCalledWith(
      "Project request submission failed",
      failure,
    );
  });
});
