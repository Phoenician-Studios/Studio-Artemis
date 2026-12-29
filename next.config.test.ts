// @vitest-environment node
import { describe, expect, it } from "vitest";
import nextConfig from "./next.config";

describe("next.config", () => {
  it("sends the security headers on every path", async () => {
    const rules = await nextConfig.headers?.();

    expect(rules).toHaveLength(1);
    expect(rules?.[0]?.source).toBe("/(.*)");
    expect(
      Object.fromEntries(
        (rules?.[0]?.headers ?? []).map(({ key, value }) => [key, value]),
      ),
    ).toMatchObject({
      "Content-Security-Policy": expect.stringContaining(
        "frame-ancestors 'none'",
      ),
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      // The voice demo needs the microphone.
      "Permissions-Policy": expect.stringContaining("microphone=(self)"),
    });
  });
});
