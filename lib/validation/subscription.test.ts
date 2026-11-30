import { describe, expect, it } from "vitest";
import {
  isSubscriptionRunning,
  paysAutomatically,
} from "@/lib/validation/subscription";

describe("isSubscriptionRunning", () => {
  it.each(["active", "trialing"] as const)("counts %s as running", (status) => {
    expect(isSubscriptionRunning(status)).toBe(true);
  });

  it.each(["incomplete", "past_due", "unpaid", "canceled"] as const)(
    "does not count %s as running",
    (status) => {
      expect(isSubscriptionRunning(status)).toBe(false);
    },
  );
});

describe("paysAutomatically", () => {
  it("follows the stored setting", () => {
    expect(paysAutomatically({ autoPay: false })).toBe(false);
    expect(paysAutomatically({ autoPay: true })).toBe(true);
  });

  it("treats a plan stored before the setting existed as paying automatically", () => {
    expect(paysAutomatically({})).toBe(true);
  });
});
