import { describe, expect, it } from "vitest";
import { processSteps } from "@/lib/content/process";

describe("processSteps", () => {
  it("has a unique id for every step", () => {
    const ids = processSteps.map((step) => step.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ends on the step that hits the mark", () => {
    expect(processSteps.at(-1)?.id).toBe("mark");
  });
});
