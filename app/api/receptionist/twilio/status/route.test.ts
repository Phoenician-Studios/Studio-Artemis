// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  testTwilioAuthToken,
  twilioRequest,
} from "@/tests/support/twilio-requests";

const phone = vi.hoisted(() => ({ finish: vi.fn() }));
const getDemoPhoneService = vi.hoisted(() => vi.fn(() => phone));

vi.mock("@/lib/services/demo-phone-service", () => ({ getDemoPhoneService }));

const { POST } = await import("@/app/api/receptionist/twilio/status/route");

const statusPath = "/api/receptionist/twilio/status";
const callSid = `CA${"0".repeat(32)}`;

const post = (callStatus: string, signature?: string | null) =>
  POST(
    twilioRequest({
      path: statusPath,
      params: { CallSid: callSid, CallStatus: callStatus, CallDuration: "42" },
      ...(signature !== undefined && { signature }),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("TWILIO_AUTH_TOKEN", testTwilioAuthToken);
  phone.finish.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/receptionist/twilio/status", () => {
  it.each(["completed", "busy", "no-answer", "failed", "canceled"])(
    "finishes the call once it is %s",
    async (status) => {
      const response = await post(status);

      expect(response.status).toBe(204);
      expect(phone.finish).toHaveBeenCalledWith({ callSid });
    },
  );

  it("ignores progress updates", async () => {
    expect((await post("in-progress")).status).toBe(204);
    expect(phone.finish).not.toHaveBeenCalled();
  });

  it("rejects a missing or bad signature", async () => {
    expect((await post("completed", null)).status).toBe(403);
    expect((await post("completed", "bad")).status).toBe(403);
    expect(phone.finish).not.toHaveBeenCalled();
  });

  it("is unavailable until the auth token is set", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");

    expect((await post("completed")).status).toBe(503);
  });

  it("answers 500 when finishing fails, so the failure shows in Twilio", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    phone.finish.mockRejectedValue(new Error("Firestore is down"));

    expect((await post("completed")).status).toBe(500);
  });
});
