import { describe, expect, it } from "vitest";
import {
  installmentPrice,
  splitIntoInstallments,
} from "@/lib/pricing/installments";

describe("installmentPrice", () => {
  it.each([
    ["divides evenly", 129_900, "$433"],
    ["rounds down to the cent", 79_900, "$266.33"],
    ["rounds up to the cent", 59_900, "$199.67"],
  ])("%s", (_, cents, price) => {
    expect(installmentPrice(cents)).toBe(price);
  });
});

describe("splitIntoInstallments", () => {
  it.each([
    [129_900, [43_300, 43_300, 43_300]],
    [59_900, [19_967, 19_967, 19_966]],
    [79_900, [26_633, 26_633, 26_634]],
  ])("splits %i cents without losing one", (cents, payments) => {
    expect(splitIntoInstallments(cents)).toEqual(payments);
  });
});
