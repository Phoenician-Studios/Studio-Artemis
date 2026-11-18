// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  anthropicBaseUrlOptions,
  getAnthropic,
  getReceptionistModelId,
  isAnthropicConfigured,
} from "@/lib/anthropic/client";
import { AnthropicNotConfiguredError } from "@/lib/anthropic/errors";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getAnthropic", () => {
  it("throws a clear error while the API key is unset", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");

    expect(() => getAnthropic()).toThrow(AnthropicNotConfiguredError);
    expect(() => getAnthropic()).toThrow(/ANTHROPIC_API_KEY/);
  });

  it("returns one shared client once the key is set", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");

    const client = getAnthropic();

    expect(client).toBeInstanceOf(Anthropic);
    expect(getAnthropic()).toBe(client);
  });
});

describe("isAnthropicConfigured", () => {
  it("is false while the key is unset", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");

    expect(isAnthropicConfigured()).toBe(false);
  });

  it("is true once the key is set", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");

    expect(isAnthropicConfigured()).toBe(true);
  });
});

describe("getReceptionistModelId", () => {
  it("defaults to Claude Opus 5.5", () => {
    vi.stubEnv("RECEPTIONIST_MODEL", "");

    expect(getReceptionistModelId()).toBe("claude-opus-5-5");
  });

  it("uses the configured model", () => {
    vi.stubEnv("RECEPTIONIST_MODEL", "claude-sonnet-5-5");

    expect(getReceptionistModelId()).toBe("claude-sonnet-5-5");
  });
});

describe("anthropicBaseUrlOptions", () => {
  it("talks to Anthropic itself by default", () => {
    expect(anthropicBaseUrlOptions({ NODE_ENV: "development" })).toEqual({});
  });

  it("points the SDK at a stand-in API for end-to-end tests", () => {
    expect(
      anthropicBaseUrlOptions({
        NODE_ENV: "development",
        ANTHROPIC_API_URL: "http://127.0.0.1:12112",
      }),
    ).toEqual({ baseURL: "http://127.0.0.1:12112" });
  });

  it("never sends production keys anywhere but Anthropic", () => {
    expect(
      anthropicBaseUrlOptions({
        NODE_ENV: "production",
        ANTHROPIC_API_URL: "http://127.0.0.1:12112",
      }),
    ).toEqual({});
  });
});
