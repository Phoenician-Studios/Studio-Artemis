import { describe, expect, it } from "vitest";
import { homeSectionHref, signInHref } from "@/lib/routes";

describe("homeSectionHref", () => {
  it("links to a section anchor on the homepage", () => {
    expect(homeSectionHref("pricing")).toBe("/#pricing");
  });
});

describe("signInHref", () => {
  it("links to the sign-in page", () => {
    expect(signInHref()).toBe("/sign-in");
  });

  it("carries the page to return to after signing in", () => {
    expect(signInHref("/portal/billing?tab=plan")).toBe(
      "/sign-in?next=%2Fportal%2Fbilling%3Ftab%3Dplan",
    );
  });
});
