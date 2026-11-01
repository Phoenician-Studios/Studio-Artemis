import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "@/lib/auth/same-origin";

const requestFrom = (origin: string | undefined) =>
  new Request("https://studioartemis.io/api/auth/session", {
    method: "POST",
    headers: origin ? { origin } : {},
  });

describe("isSameOriginRequest", () => {
  it("accepts a request from the site itself", () => {
    expect(isSameOriginRequest(requestFrom("https://studioartemis.io"))).toBe(
      true,
    );
  });

  it("rejects a request from another site", () => {
    expect(isSameOriginRequest(requestFrom("https://evil.example"))).toBe(
      false,
    );
  });

  it("rejects a request without an Origin header", () => {
    expect(isSameOriginRequest(requestFrom(undefined))).toBe(false);
  });
});
