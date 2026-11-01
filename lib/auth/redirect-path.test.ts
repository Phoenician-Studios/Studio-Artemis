import { describe, expect, it } from "vitest";
import { resolveRedirectPath } from "@/lib/auth/redirect-path";

describe("resolveRedirectPath", () => {
  it("defaults to the portal", () => {
    expect(resolveRedirectPath(null)).toBe("/portal");
    expect(resolveRedirectPath("")).toBe("/portal");
  });

  it("keeps a hash and normalizes the path", () => {
    expect(resolveRedirectPath("/portal/./billing#plan")).toBe(
      "/portal/billing#plan",
    );
  });

  it("keeps an internal path with its query", () => {
    expect(resolveRedirectPath("/portal/billing?tab=plan")).toBe(
      "/portal/billing?tab=plan",
    );
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "portal",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r\n/evil.example",
    "/portal/..//evil.example",
    "/portal/../\\evil.example",
    "/./..//evil.example",
  ])("rejects %s so sign-in can't redirect off-site", (next) => {
    expect(resolveRedirectPath(next)).toBe("/portal");
  });
});
