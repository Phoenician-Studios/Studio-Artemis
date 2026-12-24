import { formatUsd } from "@/lib/format/currency";

export const installmentCount = 3;

/** One monthly payment when a setup price is split, to the nearest cent. */
export const installmentPrice = (setupCents: number) =>
  formatUsd(Math.round(setupCents / installmentCount));
