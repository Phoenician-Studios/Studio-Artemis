import { describe, expect, it } from "vitest";
import {
  paymentRequestSettlementOptions,
  planRequestSettlementOptions,
  projectLinkOptions,
  recordedPlanStatusLabel,
} from "@/lib/content/request-history";
import { noProjectLink } from "@/lib/validation/billing";
import { aProjectRequest } from "@/tests/support/portal-fixtures";

describe("settlement options", () => {
  it("offers the portal first, then what was settled outside Stripe", () => {
    expect(paymentRequestSettlementOptions.map(({ id }) => id)).toEqual([
      "open",
      "paid",
    ]);
    expect(planRequestSettlementOptions.map(({ label }) => label)).toEqual([
      "Client starts it in the portal",
      "Active, paid outside Stripe",
      "Ended, paid outside Stripe",
    ]);
  });
});

describe("recordedPlanStatusLabel", () => {
  it("reads a recorded plan as active or ended", () => {
    expect(recordedPlanStatusLabel({ status: "paid" })).toBe("Active");
    expect(recordedPlanStatusLabel({ status: "canceled" })).toBe("Ended");
  });
});

describe("projectLinkOptions", () => {
  it("offers no project, then each project by its name and date", () => {
    expect(
      projectLinkOptions([
        aProjectRequest(),
        aProjectRequest({ id: "req_2", title: "Google Analytics Setup" }),
      ]),
    ).toEqual([
      { id: noProjectLink, label: "No project" },
      {
        id: "req_1",
        label: "Website, AI phone or chat assistant, Oct 20, 2026",
      },
      { id: "req_2", label: "Google Analytics Setup, Oct 20, 2026" },
    ]);
  });
});
