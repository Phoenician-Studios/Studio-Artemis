import { describe, expect, it } from "vitest";
import { parsePortalRequestsTab } from "@/lib/validation/portal-requests";

describe("parsePortalRequestsTab", () => {
  it("accepts each tab", () => {
    expect(parsePortalRequestsTab("projects")).toBe("projects");
    expect(parsePortalRequestsTab("changes")).toBe("changes");
  });

  it("falls back to projects for anything else, including repeated params", () => {
    expect(parsePortalRequestsTab(undefined)).toBe("projects");
    expect(parsePortalRequestsTab("bugs")).toBe("projects");
    expect(parsePortalRequestsTab(["changes", "changes"])).toBe("projects");
  });
});
