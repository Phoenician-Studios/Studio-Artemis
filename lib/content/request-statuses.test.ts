import { describe, expect, it } from "vitest";
import {
  paymentStatusLabel,
  requestStatusLabel,
  requestStatusOptions,
} from "@/lib/content/request-statuses";
import { projectRequestStatuses } from "@/lib/validation/project-request";

describe("requestStatusOptions", () => {
  it("labels every request status in pipeline order", () => {
    expect(requestStatusOptions.map(({ id }) => id)).toEqual(
      projectRequestStatuses,
    );
  });
});

describe("status labels", () => {
  it("reads a request status for people", () => {
    expect(requestStatusLabel("contacted")).toBe("Contacted");
  });

  it("reads a payment status for people", () => {
    expect(paymentStatusLabel("pending")).toBe("Awaiting payment");
  });
});
