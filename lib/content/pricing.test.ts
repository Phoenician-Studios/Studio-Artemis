import { describe, expect, it } from "vitest";
import { tierPrice } from "@/lib/content/pricing";

describe("tierPrice", () => {
  it("finds a tier's price by name", () => {
    expect(tierPrice("Landing page")).toBe("$250");
  });

  it("throws for an unknown tier", () => {
    expect(() => tierPrice("Nope")).toThrow(/No pricing tier/);
  });
});
