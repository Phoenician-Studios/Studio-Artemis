import { describe, expect, it } from "vitest";
import { installmentPrice } from "@/lib/pricing/installments";

describe("installmentPrice", () => {
  it.each([
    ["divides evenly", 129_900, "$433"],
    ["rounds down to the cent", 79_900, "$266.33"],
    ["rounds up to the cent", 59_900, "$199.67"],
  ])("%s", (_, cents, price) => {
    expect(installmentPrice(cents)).toBe(price);
  });
});
