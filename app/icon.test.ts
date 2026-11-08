import { describe, expect, it } from "vitest";
import { size } from "@/app/icon";

// Google Search only shows a site's favicon when it is square and a multiple
// of 48px; browsers accept any size, so a wrong one fails silently.
describe("icon", () => {
  it("is a square that Google Search accepts", () => {
    expect(size.width).toBe(size.height);
    expect(size.width % 48).toBe(0);
  });
});
