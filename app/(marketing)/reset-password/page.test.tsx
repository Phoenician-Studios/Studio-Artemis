import { describe, expect, it } from "vitest";
import { metadata } from "@/app/(marketing)/reset-password/page";

describe("ResetPasswordPage metadata", () => {
  it("stays out of search results", () => {
    expect(metadata).toEqual({
      title: "Reset password",
      robots: { index: false, follow: false },
    });
  });
});
