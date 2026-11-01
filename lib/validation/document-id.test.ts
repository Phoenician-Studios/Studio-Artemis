import { describe, expect, it } from "vitest";
import { isDocumentId } from "@/lib/validation/document-id";

describe("isDocumentId", () => {
  it("accepts ids Firestore generates or Stripe assigns", () => {
    expect(isDocumentId("Xk3p9QwErTy7uIoP1aSd")).toBe(true);
    expect(isDocumentId("cs_test_a1b2")).toBe(true);
  });

  it.each([
    { label: "an empty id", id: "" },
    { label: "a path", id: "a/b" },
    { label: "a dot", id: "." },
    { label: "two dots", id: ".." },
    { label: "a reserved id", id: "__name__" },
    { label: "an overlong id", id: "x".repeat(1501) },
  ])("rejects $label", ({ id }) => {
    expect(isDocumentId(id)).toBe(false);
  });
});
