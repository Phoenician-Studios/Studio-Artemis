import { describe, expect, it } from "vitest";
import { metadata } from "@/app/(marketing)/sign-up/page";

describe("SignUpPage metadata", () => {
  it("describes the page and points at the canonical path", () => {
    expect(metadata.title).toBe("Create an account");
    expect(metadata.description).toEqual(expect.any(String));
    expect(metadata.alternates).toEqual({ canonical: "/sign-up" });
  });
});
