import { describe, expect, it } from "vitest";
import { canTransitionPayment, hasReceipt } from "@/lib/validation/payment";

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

describe("hasReceipt", () => {
  it.each(["paid", "refunded"] as const)(
    "offers a receipt once %s",
    (status) => {
      expect(hasReceipt(status)).toBe(true);
    },
  );

  it.each(["pending", "failed"] as const)(
    "has no receipt while %s",
    (status) => {
      expect(hasReceipt(status)).toBe(false);
    },
  );
});
