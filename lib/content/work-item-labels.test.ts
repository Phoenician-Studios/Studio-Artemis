import { describe, expect, it } from "vitest";
import {
  workItemKindTag,
  workItemKindFromText,
  workItemKindLabel,
  workItemKindOptions,
  workItemPriorityFromText,
  workItemPriorityLabel,
  workItemPriorityOptions,
  workItemStatusFilterOptions,
  workItemStatusFromText,
  workItemStatusLabel,
  workItemStatusOptions,
} from "@/lib/content/work-item-labels";
import {
  workItemKinds,
  workItemPriorities,
  workItemStatuses,
} from "@/lib/validation/work-item";

describe("work item options", () => {
  it("labels every priority, kind and status in their schema order", () => {
    expect(workItemPriorityOptions.map(({ id }) => id)).toEqual(
      workItemPriorities,
    );
    expect(workItemKindOptions.map(({ id }) => id)).toEqual(workItemKinds);
    expect(workItemStatusOptions.map(({ id }) => id)).toEqual(workItemStatuses);
  });

  it("gives every option a label", () => {
    const options = [
      ...workItemPriorityOptions,
      ...workItemKindOptions,
      ...workItemStatusOptions,
    ];

    for (const { label } of options) expect(label).not.toBe("");
  });
});

describe("work item status filters", () => {
  it("offers open items first, then all, then each status", () => {
    expect(workItemStatusFilterOptions.map(({ label }) => label)).toEqual([
      "Open",
      "All",
      "To do",
      "In progress",
      "Blocked",
      "Ready for review",
      "Done",
      "Won't do",
    ]);
  });
});

describe("work item labels", () => {
  it("reads the sheet's wording", () => {
    expect(workItemPriorityLabel("quick_win")).toBe("Quick win");
    expect(workItemKindLabel("bug")).toBe("Bug");
    expect(workItemStatusLabel("to_do")).toBe("To do");
    expect(workItemStatusLabel("in_review")).toBe("Ready for review");
    expect(workItemStatusLabel("wont_do")).toBe("Won't do");
  });
});

describe("work item values from text", () => {
  it.each([
    ["Quick win", "quick_win"],
    ["quick_win", "quick_win"],
    ["QUICK WIN", "quick_win"],
    ["  quick   win ", "quick_win"],
    ["quick__win", "quick_win"],
    ["Later", "later"],
  ])("reads the priority %j as %s", (text, id) => {
    expect(workItemPriorityFromText(text)).toBe(id);
  });

  it.each([
    ["Ready for review", "in_review"],
    ["in_review", "in_review"],
    ["IN REVIEW", "in_review"],
    ["Won't do", "wont_do"],
    ["wont_do", "wont_do"],
    ["won’t do", "wont_do"],
    ["In progress", "in_progress"],
  ])("reads the status %j as %s", (text, id) => {
    expect(workItemStatusFromText(text)).toBe(id);
  });

  it("reads a kind", () => {
    expect(workItemKindFromText("feature")).toBe("feature");
    expect(workItemKindFromText(" Content ")).toBe("content");
  });

  it("finds nothing for unknown or blank text", () => {
    expect(workItemPriorityFromText("urgent")).toBeUndefined();
    expect(workItemStatusFromText("")).toBeUndefined();
    expect(workItemKindFromText("   ")).toBeUndefined();
  });
});

describe("workItemKindTag", () => {
  it("tags a change with its named type", () => {
    expect(workItemKindTag("feature")).toBe("Feature");
    expect(workItemKindTag("bug")).toBe("Bug");
  });

  it("leaves a change of no particular type untagged", () => {
    expect(workItemKindTag("other")).toBeUndefined();
  });
});
