import { describe, expect, it } from "vitest";
import {
  sessionCookieName,
  sessionCookieOptions,
  sessionDurationMs,
} from "@/lib/auth/session-cookie";

describe("session cookie", () => {
  it("lasts five days", () => {
    expect(sessionDurationMs).toBe(5 * 24 * 60 * 60 * 1000);
  });

  it("is httpOnly, same-site lax and scoped to the whole site", () => {
    expect(sessionCookieOptions({ secure: true })).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 5 * 24 * 60 * 60,
    });
  });

  it("has a stable name the proxy can read", () => {
    expect(sessionCookieName).toBe("session");
  });
});
