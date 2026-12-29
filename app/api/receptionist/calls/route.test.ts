// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AnthropicNotConfiguredError } from "@/lib/anthropic/errors";
import { CallRateLimitError } from "@/lib/services/receptionist-errors";

const receptionist = vi.hoisted(() => ({ startCall: vi.fn() }));
const getReceptionistService = vi.hoisted(() => vi.fn(() => receptionist));

const isBotRequest = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock("@/lib/security/is-bot-request", () => ({ isBotRequest }));

vi.mock("@/lib/services/receptionist-service", () => ({
  getReceptionistService,
}));

const { POST } = await import("@/app/api/receptionist/calls/route");

const siteOrigin = "http://localhost:3000";

const startRequest = (origin = siteOrigin) =>
  new Request(`${siteOrigin}/api/receptionist/calls`, {
    method: "POST",
    headers: { origin, "x-forwarded-for": "1.2.3.4" },
  });

beforeEach(() => {
  vi.clearAllMocks();
  isBotRequest.mockResolvedValue(false);
  getReceptionistService.mockImplementation(() => receptionist);
});

describe("POST /api/receptionist/calls", () => {
  it("starts a browser call rate limited by client IP", async () => {
    receptionist.startCall.mockResolvedValue({
      callId: "call-id",
      greeting: "Hi!",
    });

    const response = await POST(startRequest());

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      callId: "call-id",
      greeting: "Hi!",
    });
    expect(receptionist.startCall).toHaveBeenCalledWith({
      channel: "browser",
      clientKey: "1.2.3.4",
    });
  });

  it("rejects a cross-site request", async () => {
    const response = await POST(startRequest("https://evil.example"));

    expect(response.status).toBe(403);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });

  it("refuses a bot", async () => {
    isBotRequest.mockResolvedValue(true);

    expect((await POST(startRequest())).status).toBe(403);
    expect(receptionist.startCall).not.toHaveBeenCalled();
  });

  it("answers 429 once a client has started too many calls", async () => {
    receptionist.startCall.mockRejectedValue(new CallRateLimitError());

    expect((await POST(startRequest())).status).toBe(429);
  });

  it("answers 503 while the Anthropic key is unset", async () => {
    getReceptionistService.mockImplementation(() => {
      throw new AnthropicNotConfiguredError("ANTHROPIC_API_KEY");
    });

    const response = await POST(startRequest());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "The AI receptionist demo isn't available yet.",
    });
  });
});
