import { describe, expect, it } from "vitest";
import { metadata } from "@/app/(marketing)/verify-email/page";

describe("VerifyEmailPage metadata", () => {
  it("stays out of search results", () => {
    expect(metadata).toEqual({
      title: "Verify your email",
      robots: { index: false, follow: false },
    });
  });
});
