import { describe, expect, it } from "vitest";
import {
  budgetLabel,
  budgetOptions,
  describeProjectPicks,
  describeServices,
  serviceOptions,
  timelineLabel,
  timelineOptions,
} from "@/lib/content/project-request-options";
import {
  budgetIds,
  serviceIds,
  timelineIds,
} from "@/lib/validation/project-request";

describe("project request options", () => {
  it("label every stored id, in order", () => {
    expect(serviceOptions.map(({ id }) => id)).toEqual(serviceIds);
    expect(budgetOptions.map(({ id }) => id)).toEqual(budgetIds);
    expect(timelineOptions.map(({ id }) => id)).toEqual(timelineIds);
  });
});

describe("describeProjectPicks", () => {
  it("joins the picked labels in display order", () => {
    expect(
      describeProjectPicks({
        services: ["ai-assistant", "website"],
        budget: "10k-25k",
        timeline: "1-3-months",
      }),
    ).toBe("Website, AI phone or chat assistant · $10k–25k · 1–3 months");
  });

  it("says when nothing is picked yet", () => {
    expect(describeProjectPicks({ services: [] })).toBe("Nothing selected");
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
    expect(timelineLabel("flexible")).toBe("Flexible");
  });
});
