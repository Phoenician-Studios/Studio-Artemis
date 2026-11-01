import { describe, expect, it } from "vitest";
import { metadata } from "@/app/(marketing)/sign-up/page";

describe("SignUpPage metadata", () => {
  it("stays out of search results", () => {
    expect(metadata).toEqual({
      title: "Create an account",
      robots: { index: false, follow: false },
    });
  });
});
