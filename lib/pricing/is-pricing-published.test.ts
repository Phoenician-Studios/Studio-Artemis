// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFlag } from "@/lib/launchdarkly/read-flag";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));
vi.mock("@/lib/launchdarkly/read-flag", () => ({ readFlag: vi.fn() }));

describe("isPricingPublished", () => {
  beforeEach(() => vi.mocked(readFlag).mockReset());
  afterEach(() => vi.unstubAllEnvs());

  it.each([true, false])("follows the LaunchDarkly flag: %j", async (isOn) => {
    vi.stubEnv("LAUNCHDARKLY_SDK_KEY", "sdk-test");
    vi.stubEnv("SHOW_PRICING", String(!isOn));
    vi.mocked(readFlag).mockResolvedValue(isOn);

    expect(await isPricingPublished()).toBe(isOn);
    expect(readFlag).toHaveBeenCalledWith("sdk-test", "show-pricing");
  });

  it.each([
    ["true", true],
    ["", false],
  ])("falls back to SHOW_PRICING=%j without a key", async (value, isOn) => {
    vi.stubEnv("LAUNCHDARKLY_SDK_KEY", "");
    vi.stubEnv("SHOW_PRICING", value);

    expect(await isPricingPublished()).toBe(isOn);
    expect(readFlag).not.toHaveBeenCalled();
  });
});
