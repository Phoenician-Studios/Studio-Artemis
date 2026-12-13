import { describe, expect, it } from "vitest";
import { projectStatusDisplay } from "@/lib/content/portal-statuses";

describe("projectStatusDisplay", () => {
  it("shows the pipeline label before the project is won", () => {
    expect(projectStatusDisplay({ status: "quoted" })).toEqual({
      label: "Quote sent",
      tone: "attention",
    });
    expect(projectStatusDisplay({ status: "lost" }).label).toBe("Closed");
  });

  it("shows where the work stands once won", () => {
    expect(
      projectStatusDisplay({ status: "won", deliveryStatus: "completed" }),
    ).toEqual({ label: "Completed", tone: "positive" });
  });

  it("reads a won project with no delivery status as in progress", () => {
    expect(projectStatusDisplay({ status: "won" }).label).toBe("In progress");
  });
});
