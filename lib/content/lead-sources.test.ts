import { describe, expect, it } from "vitest";
import {
  describeCampaign,
  referralSourceLabel,
} from "@/lib/content/lead-sources";

describe("lead sources", () => {
  it("names how a visitor heard about the studio", () => {
    expect(referralSourceLabel("outreach")).toBe("You called or visited me");
  });

  it("writes out only the campaign parts there are", () => {
    expect(
      describeCampaign({ source: "flyer", medium: "print", term: "plumber" }),
    ).toBe("source flyer, medium print, term plumber");
  });
});
