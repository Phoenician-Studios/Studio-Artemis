import {
  encodePriceSelection,
  type PriceSelection,
} from "@/lib/pricing/price-selection";
import { routes } from "@/lib/routes";

export const requestedPriceParam = "price";

/** The contact form with the calculator's picks and price attached. */
export const pricedRequestHref = (selection: PriceSelection) =>
  `${routes.contact}?${requestedPriceParam}=${encodePriceSelection(selection)}`;
