import { formatUsd } from "@/lib/format/currency";

export const installmentCount = 3;

const installmentCents = (setupCents: number) =>
  Math.round(setupCents / installmentCount);

/** One monthly payment when a setup price is split, to the nearest cent. */
export const installmentPrice = (setupCents: number) =>
  formatUsd(installmentCents(setupCents));

/** Every payment in order. The last takes the odd cent, so they add up. */
export const splitIntoInstallments = (
  setupCents: number,
): readonly [first: number, second: number, last: number] => {
  const payment = installmentCents(setupCents);
  return [payment, payment, setupCents - 2 * payment];
};
