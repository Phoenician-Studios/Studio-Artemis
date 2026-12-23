import type { PriceItem } from "@/lib/content/price-list";
import {
  estimatePrice,
  hasWebsite,
  itemsInPrice,
  type PriceLine,
} from "@/lib/pricing/estimate";
import type { PriceSelection } from "@/lib/pricing/price-selection";
import type { Agreement, AgreementLine } from "@/lib/types/models";

const toAgreementLine = ({ name, cents }: PriceLine): AgreementLine => ({
  name,
  amount: cents,
});

const scopeDetails = ({ id, description, info }: PriceItem, pages: number) =>
  [description, id === "website" && `Up to ${pages} pages.`, info]
    .filter(Boolean)
    .join(" ");

/** What a visitor's picks commit both sides to, at today's prices. */
export const draftAgreement = (
  selection: PriceSelection,
  pricedAt: Date,
): Agreement => {
  const { oneTimeLines, monthlyLines } = estimatePrice(selection);
  return {
    scope: itemsInPrice(selection).map((item) => ({
      name: item.name,
      details: scopeDetails(item, selection.pages),
    })),
    includesWebsite: hasWebsite(selection),
    oneTimeLines: oneTimeLines.map(toAgreementLine),
    monthlyLines: monthlyLines.map(toAgreementLine),
    needsFinalPrice: oneTimeLines.some(({ isFrom }) => isFrom),
    pricedAt,
  };
};
