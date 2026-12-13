import { describe, expect, it } from "vitest";
import { deliveryStatusOf } from "@/lib/project-requests/delivery";

describe("deliveryStatusOf", () => {
  it("has none before the project is won", () => {
    expect(
      deliveryStatusOf({ status: "quoted", deliveryStatus: "completed" }),
    ).toBeUndefined();
  });

  it("is the stored status once won", () => {
    expect(deliveryStatusOf({ status: "won", deliveryStatus: "on_hold" })).toBe(
      "on_hold",
    );
  });

  it("reads a won project saved without one as in progress", () => {
    expect(deliveryStatusOf({ status: "won" })).toBe("in_progress");
  });
});
