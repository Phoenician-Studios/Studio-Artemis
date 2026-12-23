import {
  includedPages,
  maxPages,
  type MonthlyItemId,
  monthlyItemIds,
  type OneTimeItemId,
  oneTimeItemIds,
} from "@/lib/content/price-list";
import { z } from "zod";

export const startingPointIds = [
  "google-business",
  "package",
  "website",
] as const;

export type StartingPointId = (typeof startingPointIds)[number];

/** Hosting comes with a website, so nobody adds it. */
export type AddOnId = OneTimeItemId | Exclude<MonthlyItemId, "hosting">;

export const addOnIds: readonly AddOnId[] = [
  ...oneTimeItemIds,
  ...monthlyItemIds.filter((id) => id !== "hosting"),
];

export const priceSelectionSchema = z.object({
  start: z.enum(startingPointIds),
  pages: z.number().int().min(includedPages).max(maxPages),
  addOns: z.array(z.enum(addOnIds)).max(addOnIds.length),
});

export type PriceSelection = z.infer<typeof priceSelectionSchema>;

export const defaultPriceSelection: PriceSelection = {
  start: "package",
  pages: includedPages,
  addOns: [],
};

const separator = ".";

/** Short enough for a link, like `package.5.logo.care-pro`. */
export const encodePriceSelection = ({
  start,
  pages,
  addOns,
}: PriceSelection) => [start, pages, ...addOns].join(separator);

/** Undefined for a link that was edited or has gone out of date. */
export const decodePriceSelection = (
  code: string | null,
): PriceSelection | undefined => {
  const [start, pages, ...addOns] = code?.split(separator) ?? [];
  return priceSelectionSchema.safeParse({
    start,
    pages: Number(pages),
    addOns,
  }).data;
};
