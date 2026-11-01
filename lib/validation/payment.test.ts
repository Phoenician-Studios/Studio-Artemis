import { describe, expect, it } from "vitest";
import { canTransitionPayment } from "@/lib/validation/payment";

describe("canTransitionPayment", () => {
  it.each([
    ["pending", "paid"],
    ["pending", "failed"],
    ["failed", "paid"],
    ["paid", "refunded"],
    ["paid", "paid"],
  ] as const)("allows %s -> %s", (from, to) => {
    expect(canTransitionPayment(from, to)).toBe(true);
  });

  it.each([
    ["failed", "pending"],
    ["paid", "pending"],
    ["paid", "failed"],
    ["refunded", "paid"],
  ] as const)("refuses the stale %s -> %s", (from, to) => {
    expect(canTransitionPayment(from, to)).toBe(false);
  });
});
