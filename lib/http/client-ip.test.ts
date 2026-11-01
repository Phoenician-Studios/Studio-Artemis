import { describe, expect, it } from "vitest";
import { getClientIp } from "@/lib/http/client-ip";

describe("getClientIp", () => {
  it("takes the first address the proxy forwarded", () => {
    const headers = new Headers({
      "x-forwarded-for": " 203.0.113.7 , 10.0.0.1",
    });

    expect(getClientIp(headers)).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip", () => {
    const headers = new Headers({ "x-real-ip": "198.51.100.2" });

    expect(getClientIp(headers)).toBe("198.51.100.2");
  });

  it("groups requests without an address under one key", () => {
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
