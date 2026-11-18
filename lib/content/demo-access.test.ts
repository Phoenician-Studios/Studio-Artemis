import { describe, expect, it } from "vitest";
import {
  demoAccessSummary,
  demoChannelsLabel,
  demoGrantState,
  demoInviteMailtoHref,
} from "@/lib/content/demo-access";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

describe("demoChannelsLabel", () => {
  it("names the demos in order", () => {
    expect(demoChannelsLabel(["phone", "chat"])).toBe("Phone and Chat");
    expect(demoChannelsLabel(["chat"])).toBe("Chat");
  });
});

describe("demoGrantState", () => {
  const at = new Date("2026-11-20T00:00:00.000Z");

  it("is active until it expires", () => {
    expect(demoGrantState(buildDemoGrant(), at)).toBe("active");
    expect(demoGrantState(buildDemoGrant({ expiresAt: at }), at)).toBe(
      "expired",
    );
  });

  it("is revoked once revoked, even before it expires", () => {
    expect(demoGrantState(buildDemoGrant({ revokedAt: at }), at)).toBe(
      "revoked",
    );
  });
});

describe("demoAccessSummary", () => {
  it("says when access ends and how many minutes are left", () => {
    expect(demoAccessSummary(buildDemoGrant({ minutesUsed: 12 }))).toBe(
      "Available until Nov 25, 2026 · 18 of 30 minutes left",
    );
  });

  it("never shows negative minutes", () => {
    expect(demoAccessSummary(buildDemoGrant({ minutesUsed: 45 }))).toContain(
      "0 of 30 minutes left",
    );
  });
});

describe("demoInviteMailtoHref", () => {
  it("addresses the requester with the link and its expiry", () => {
    const href = demoInviteMailtoHref({
      name: "Grace",
      email: "grace@example.com",
      url: "https://studioartemis.io/demo/abc",
      expiresAt: new Date("2026-11-25T10:00:00.000Z"),
    });
    const url = new URL(href);

    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe("grace%40example.com");
    expect(url.searchParams.get("subject")).toBe(
      "Your Studio Artemis receptionist demo",
    );
    expect(url.searchParams.get("body")).toContain(
      "https://studioartemis.io/demo/abc",
    );
    expect(url.searchParams.get("body")).toContain("Nov 25, 2026");
    expect(href).not.toContain("+");
  });
});
