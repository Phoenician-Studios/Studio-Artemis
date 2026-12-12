import { describe, expect, it } from "vitest";
import { parseRequestsTab } from "@/lib/validation/requests-tab";

describe("parseRequestsTab", () => {
  it("accepts each tab", () => {
    expect(parseRequestsTab("projects")).toBe("projects");
    expect(parseRequestsTab("changes")).toBe("changes");
  });

  it("falls back to projects for anything else, including repeated params", () => {
    expect(parseRequestsTab(undefined)).toBe("projects");
    expect(parseRequestsTab("work-items")).toBe("projects");
    expect(parseRequestsTab(["changes", "changes"])).toBe("projects");
  });
});
