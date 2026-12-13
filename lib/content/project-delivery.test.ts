import { describe, expect, it } from "vitest";
import {
  deliveryStatusLabel,
  deliveryStatusOptions,
} from "@/lib/content/project-delivery";
import { projectDeliveryStatuses } from "@/lib/validation/project-request";

describe("delivery status options", () => {
  it("label every stored status, in order", () => {
    expect(deliveryStatusOptions.map(({ id }) => id)).toEqual(
      projectDeliveryStatuses,
    );
    expect(deliveryStatusOptions.map(({ label }) => label)).toEqual([
      "Not started",
      "In progress",
      "In review",
      "On hold",
      "Completed",
    ]);
  });

  it("names one status", () => {
    expect(deliveryStatusLabel("in_review")).toBe("In review");
  });
});
