import {
  oneTimeItems,
  packageItemIds,
  packagePartsCents,
  packagePriceCents,
  packageSavingsCents,
  type PriceItemId,
} from "@/lib/content/price-list";
import { formatUsd } from "@/lib/format/currency";
import { isInStart, isPicked, sumCents } from "@/lib/pricing/estimate";
import type { PriceSelection } from "@/lib/pricing/price-selection";

export type PackageOffer = {
  message: string;
  /** Close enough to the package that switching makes sense. */
  isWorthSwitching: boolean;
};

const partPhrases: Record<(typeof packageItemIds)[number], string> = {
  "google-business": "a Google Business Profile",
  website: "a website",
  analytics: "analytics",
  "google-ads": "Google Ads setup",
};

const worthSwitchingWithinCents = 30_000;

const joinPhrases = (phrases: readonly string[]) =>
  new Intl.ListFormat("en-US", { type: "conjunction" })
    .format(phrases)
    // The site's copy uses no serial comma.
    .replace(", and ", " and ");

/** How the selection compares with buying the package. */
export const packageOffer = (selection: PriceSelection): PackageOffer => {
  if (selection.start === "package") {
    return {
      message: `You save ${formatUsd(packageSavingsCents)}. Bought one by one, these four parts cost ${formatUsd(packagePartsCents)}.`,
      isWorthSwitching: false,
    };
  }

  const isMissing = (id: PriceItemId) =>
    !isInStart(selection, id) && !isPicked(selection, id);
  const missing = packageItemIds.filter(isMissing);
  const partsCents = sumCents(
    packageItemIds
      .filter((id) => !isMissing(id))
      .map((id) => oneTimeItems[id].priceCents),
  );
  const gapCents = packagePriceCents - partsCents;
  const missingParts = joinPhrases(missing.map((id) => partPhrases[id]));

  if (gapCents > worthSwitchingWithinCents) {
    return {
      message:
        "Not ready for everything? Start here and add the rest when you want it.",
      isWorthSwitching: false,
    };
  }
  if (gapCents > 0) {
    return {
      message: `For ${formatUsd(gapCents)} more, the Complete package adds ${missingParts}.`,
      isWorthSwitching: true,
    };
  }
  return {
    message: `The Complete package covers these parts for ${formatUsd(-gapCents)} less${missingParts ? `, and adds ${missingParts}` : ""}.`,
    isWorthSwitching: true,
  };
};
