import { describe, expect, it } from "vitest";
import { homeSectionHref } from "@/lib/routes";

describe("homeSectionHref", () => {
  it("links to a section anchor on the homepage", () => {
    expect(homeSectionHref("pricing")).toBe("/#pricing");
  });
});
