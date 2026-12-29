// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callerKeyFor } from "@/lib/twilio/caller-key";

beforeEach(() => vi.stubEnv("TWILIO_AUTH_TOKEN", "token-1"));
afterEach(() => vi.unstubAllEnvs());

describe("callerKeyFor", () => {
  it("is stable per caller and never holds the number", () => {
    const key = callerKeyFor("+15550102030");

    expect(callerKeyFor("+15550102030")).toBe(key);
    expect(callerKeyFor("+15550102031")).not.toBe(key);
    expect(key).not.toContain("5550102030");
  });

  it("can't be recomputed without the auth token", () => {
    const key = callerKeyFor("+15550102030");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "token-2");

    expect(callerKeyFor("+15550102030")).not.toBe(key);
  });
});
