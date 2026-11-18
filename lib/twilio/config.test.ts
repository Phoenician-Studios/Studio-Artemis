// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDemoPhoneNumber, getTwilioAuthToken } from "@/lib/twilio/config";
import { TwilioNotConfiguredError } from "@/lib/twilio/errors";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getTwilioAuthToken", () => {
  it("throws a clear error while the token is unset", () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");
    expect(getTwilioAuthToken).toThrow(TwilioNotConfiguredError);
  });

  it("returns the configured token", () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "twilio-token");
    expect(getTwilioAuthToken()).toBe("twilio-token");
  });
});

describe("getDemoPhoneNumber", () => {
  it("is unset until both the token and the number are", () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");
    vi.stubEnv("TWILIO_PHONE_NUMBER", "+15550102030");
    expect(getDemoPhoneNumber()).toBeUndefined();

    vi.stubEnv("TWILIO_AUTH_TOKEN", "twilio-token");
    vi.stubEnv("TWILIO_PHONE_NUMBER", "");
    expect(getDemoPhoneNumber()).toBeUndefined();
  });

  it("returns the number once Twilio is configured", () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "twilio-token");
    vi.stubEnv("TWILIO_PHONE_NUMBER", "+15550102030");
    expect(getDemoPhoneNumber()).toBe("+15550102030");
  });
});
