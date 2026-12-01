/**
 * True for the item that would sit alone on the last row of a two-column
 * grid, so callers can widen it to span both columns.
 */
export const isUnpairedLastItem = (index: number, count: number) =>
  count % 2 === 1 && index === count - 1;
