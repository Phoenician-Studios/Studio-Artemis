import { describe, expect, it } from "vitest";
import { isUnpairedLastItem } from "@/lib/layout/two-column-grid";

describe("isUnpairedLastItem", () => {
  it("flags the last item of an odd count, which would sit alone on its row", () => {
    expect(isUnpairedLastItem(6, 7)).toBe(true);
    expect(isUnpairedLastItem(0, 1)).toBe(true);
  });

  it("leaves every other item alone", () => {
    expect(isUnpairedLastItem(5, 7)).toBe(false);
    expect(isUnpairedLastItem(0, 7)).toBe(false);
  });

  it("never flags an item when the count is even", () => {
    expect(isUnpairedLastItem(3, 4)).toBe(false);
  });
});
