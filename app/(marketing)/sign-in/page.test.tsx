import { describe, expect, it } from "vitest";
import { metadata } from "@/app/(marketing)/sign-in/page";

describe("SignInPage metadata", () => {
  it("describes the page and points at the canonical path", () => {
    expect(metadata.title).toBe("Sign in");
    expect(metadata.description).toEqual(expect.any(String));
    expect(metadata.alternates).toEqual({ canonical: "/sign-in" });
  });
});
