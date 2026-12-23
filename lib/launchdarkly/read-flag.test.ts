// @vitest-environment node
import { init } from "@launchdarkly/node-server-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFlag } from "@/lib/launchdarkly/read-flag";

const client = vi.hoisted(() => ({
  waitForInitialization: vi.fn(),
  boolVariation: vi.fn(),
  flush: vi.fn(),
  close: vi.fn(),
}));

vi.mock("@launchdarkly/node-server-sdk", () => ({ init: vi.fn(() => client) }));

describe("readFlag", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the flag's value and closes the connection", async () => {
    client.boolVariation.mockResolvedValue(true);

    expect(await readFlag("sdk-test", "show-pricing")).toBe(true);
    expect(init).toHaveBeenCalledWith("sdk-test", { stream: false });
    expect(client.boolVariation).toHaveBeenCalledWith(
      "show-pricing",
      expect.objectContaining({ kind: "site" }),
      false,
    );
    expect(client.close).toHaveBeenCalledOnce();
  });

  it("is off when LaunchDarkly can't be reached", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    client.waitForInitialization.mockRejectedValueOnce(new Error("timeout"));

    expect(await readFlag("sdk-test", "show-pricing")).toBe(false);
    expect(logged).toHaveBeenCalled();
    expect(client.close).toHaveBeenCalledOnce();
    logged.mockRestore();
  });
});
