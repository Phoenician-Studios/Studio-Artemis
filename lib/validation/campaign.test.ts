import { describe, expect, it } from "vitest";
import { campaignSchema } from "@/lib/validation/campaign";

describe("campaignSchema", () => {
  it("keeps the parts of a tagged link", () => {
    const campaign = { source: "door-hanger", medium: "print" };

    expect(campaignSchema.parse(campaign)).toEqual(campaign);
  });

  it("cuts long values and flattens line breaks, which end up in an email", () => {
    const { source, medium } = campaignSchema.parse({
      source: "a".repeat(500),
      medium: " print\n\nEmail: someone@example.com ",
    });

    expect(source).toHaveLength(100);
    expect(medium).toBe("print Email: someone@example.com");
  });

  it("drops blank parts", () => {
    expect(campaignSchema.parse({ source: "  " }).source).toBeUndefined();
  });
});
