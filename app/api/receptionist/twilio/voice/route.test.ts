// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnthropicNotConfiguredError } from "@/lib/anthropic/errors";
import { phoneDemoScript } from "@/lib/content/demo-phone";
import { callerKeyFor } from "@/lib/twilio/caller-key";
import {
  testTwilioAuthToken,
  twilioRequest,
} from "@/tests/support/twilio-requests";

const phone = vi.hoisted(() => ({
  answer: vi.fn(),
  enterCode: vi.fn(),
  converse: vi.fn(),
}));
const getDemoPhoneService = vi.hoisted(() => vi.fn(() => phone));

vi.mock("@/lib/services/demo-phone-service", () => ({ getDemoPhoneService }));

const { POST } = await import("@/app/api/receptionist/twilio/voice/route");

const voicePath = "/api/receptionist/twilio/voice";
const callSid = `CA${"0".repeat(32)}`;
const from = "+15550102030";

const post = (
  options: Partial<Parameters<typeof twilioRequest>[0]> & {
    params?: Record<string, string>;
  } = {},
) =>
  POST(
    twilioRequest({
      path: voicePath,
      params: { CallSid: callSid, From: from, AccountSid: "AC1" },
      ...options,
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("TWILIO_AUTH_TOKEN", testTwilioAuthToken);
  getDemoPhoneService.mockImplementation(() => phone);
  phone.answer.mockResolvedValue([{ verb: "hangup" }]);
  phone.enterCode.mockResolvedValue([{ verb: "say", text: "Hi & welcome" }]);
  phone.converse.mockResolvedValue([{ verb: "hangup" }]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/receptionist/twilio/voice", () => {
  it("answers a signed call with TwiML", async () => {
    const response = await post();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/xml; charset=utf-8",
    );
    expect(await response.text()).toBe(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>',
    );
    expect(phone.answer).toHaveBeenCalledWith({ callSid });
  });

  it("passes the keyed digits to the code step and escapes the reply", async () => {
    const path = `${voicePath}?step=code`;
    const response = await post({
      path,
      params: { CallSid: callSid, From: from, Digits: "123456" },
    });

    expect(await response.text()).toContain("Hi &amp; welcome");
    expect(phone.enterCode).toHaveBeenCalledWith({
      callSid,
      digits: "123456",
      callerKey: callerKeyFor(from),
    });
  });

  it("passes what the caller said to the speech step", async () => {
    const path = `${voicePath}?step=speech`;
    await post({
      path,
      params: { CallSid: callSid, SpeechResult: "What do you build?" },
    });

    expect(phone.converse).toHaveBeenCalledWith({
      callSid,
      speech: "What do you build?",
      callerKey: callerKeyFor("unknown"),
    });
  });

  it("rejects a missing or bad signature", async () => {
    expect((await post({ signature: null })).status).toBe(403);
    expect((await post({ signature: "bad" })).status).toBe(403);
    expect(phone.answer).not.toHaveBeenCalled();
  });

  it("rejects a signature made with another token", async () => {
    expect((await post({ authToken: "other-token" })).status).toBe(403);
  });

  it("rejects a signature for another step's URL", async () => {
    const response = await post({
      path: `${voicePath}?step=speech`,
      signedPath: `${voicePath}?step=code`,
    });

    expect(response.status).toBe(403);
  });

  it("rejects tampered parameters", async () => {
    const request = twilioRequest({
      path: voicePath,
      params: { CallSid: callSid, Digits: "123456" },
    });
    const body = (await request.text()).replace("123456", "654321");
    const tampered = new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body,
    });

    expect((await POST(tampered)).status).toBe(403);
  });

  it("is unavailable until the auth token is set", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");

    expect((await post()).status).toBe(503);
  });

  it("rejects a malformed call", async () => {
    expect((await post({ params: { CallSid: "nope" } })).status).toBe(400);
  });

  it("tells the caller when the receptionist isn't configured", async () => {
    getDemoPhoneService.mockImplementation(() => {
      throw new AnthropicNotConfiguredError("ANTHROPIC_API_KEY");
    });

    const text = await (await post()).text();

    expect(text).toContain(
      phoneDemoScript.unavailable.replaceAll("'", "&apos;"),
    );
    expect(text).toContain("<Hangup/>");
  });

  it("apologizes and hangs up when the demo fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    phone.answer.mockRejectedValue(new Error("Firestore is down"));

    const response = await post();

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("<Hangup/>");
  });
});
