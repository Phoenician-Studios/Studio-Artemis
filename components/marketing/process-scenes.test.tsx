import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { processScenes } from "@/components/marketing/process-scenes";

const DesignScene = processScenes.design;

const sketchedParts = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("[data-story-block]")).map((part) =>
    part.getAttribute("data-story-block"),
  );

describe("processScenes.design", () => {
  it("sketches a page layout: header, hero with its calls to action, then cards", () => {
    const { container } = render(<DesignScene />);

    expect(sketchedParts(container)).toEqual(["header", "hero", "cards"]);
  });

  it("is decoration only, so screen readers skip the sketch", () => {
    const { container } = render(<DesignScene />);

    for (const part of container.querySelectorAll("[data-story-block]")) {
      expect(part.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });
});
