import { describe, expect, it } from "vitest";
import { metadata } from "@/app/(marketing)/sign-in/page";

describe("SignInPage metadata", () => {
  it("stays out of search results", () => {
    expect(metadata).toEqual({
      title: "Sign in",
      robots: { index: false, follow: false },
    });
  });
});
