import { describe, expect, it } from "vitest";
import { getClientIp } from "@/lib/http/client-ip";

describe("getClientIp", () => {
  it("trusts the address Cloudflare saw", () => {
    const headers = new Headers({
      "cf-connecting-ip": "203.0.113.7",
      "x-forwarded-for": "198.51.100.9, 203.0.113.7",
    });

    expect(getClientIp(headers)).toBe("203.0.113.7");
  });

  it("ignores x-forwarded-for, which a visitor can forge on Cloudflare", () => {
    const headers = new Headers({ "x-forwarded-for": "198.51.100.9" });

    expect(getClientIp(headers)).toBe("unknown");
  });

  it("groups requests without an address under one key", () => {
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
