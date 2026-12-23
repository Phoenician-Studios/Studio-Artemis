import { describe, expect, it } from "vitest";
import {
  budgetLabel,
  budgetOptions,
  describeServices,
  projectTitle,
  serviceOptions,
  timelineLabel,
  timelineOptions,
} from "@/lib/content/project-request-options";
import {
  budgetIds,
  offeredBudgetIds,
  serviceIds,
  timelineIds,
} from "@/lib/validation/project-request";

describe("project request options", () => {
  it("label every stored id, in order", () => {
    expect(serviceOptions.map(({ id }) => id)).toEqual(serviceIds);
    expect(budgetOptions.map(({ id }) => id)).toEqual(offeredBudgetIds);
    expect(timelineOptions.map(({ id }) => id)).toEqual(timelineIds);
  });
});

describe("budgetLabel", () => {
  it("labels every stored range, including retired ones", () => {
    for (const id of budgetIds)
      expect(budgetLabel(id)).toEqual(expect.any(String));
    expect(budgetLabel("under-5k")).toBe("Under $5k");
  });
});

describe("single-pick labels", () => {
  it("join service labels in catalog order", () => {
    expect(describeServices(["ai-assistant", "website"])).toBe(
      "Website, AI phone or chat assistant",
    );
  });

  it("label a budget and a timeline", () => {
    expect(budgetLabel("25k-plus")).toBe("$25k+");
    expect(budgetLabel("under-1k")).toBe("Under $1k");
    expect(timelineLabel("flexible")).toBe("Flexible");
  });
});

describe("projectTitle", () => {
  it("is the name the studio gave the project", () => {
    expect(
      projectTitle({ title: "Google Analytics Setup", services: ["website"] }),
    ).toBe("Google Analytics Setup");
  });

  it("falls back to the services without one", () => {
    expect(projectTitle({ services: ["website", "ai-assistant"] })).toBe(
      "Website, AI phone or chat assistant",
    );
  });

  it("still has something to show for a message without services", () => {
    expect(projectTitle({ services: [] })).toBe("New inquiry");
  });
});
