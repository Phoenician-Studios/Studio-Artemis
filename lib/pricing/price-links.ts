import { servicesInPrice } from "@/lib/pricing/estimate";
import {
  encodePriceSelection,
  type PriceSelection,
} from "@/lib/pricing/price-selection";
import { startProjectHref } from "@/lib/routes";

export const requestedPriceParam = "price";

/** The quote form with the calculator's picks and price filled in. */
export const pricedRequestHref = (selection: PriceSelection) =>
  `${startProjectHref(servicesInPrice(selection))}&${requestedPriceParam}=${encodePriceSelection(selection)}`;
