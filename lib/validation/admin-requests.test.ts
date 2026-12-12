import { describe, expect, it } from "vitest";
import { parseAdminRequestsTab } from "@/lib/validation/admin-requests";

describe("parseAdminRequestsTab", () => {
  it("accepts each tab", () => {
    expect(parseAdminRequestsTab("projects")).toBe("projects");
    expect(parseAdminRequestsTab("changes")).toBe("changes");
  });

  it("falls back to projects for anything else, including repeated params", () => {
    expect(parseAdminRequestsTab(undefined)).toBe("projects");
    expect(parseAdminRequestsTab("work-items")).toBe("projects");
    expect(parseAdminRequestsTab(["changes", "changes"])).toBe("projects");
  });
});
