import { routes } from "../routes";

/**
 * Sends old pricing links to Services while the prices are hidden. Temporary,
 * because browsers and search engines keep a permanent redirect even after
 * the page is published.
 */
export const pricingRedirects = (isPricingPublished: boolean) =>
  isPricingPublished
    ? []
    : [
        {
          source: routes.pricing,
          destination: routes.services,
          permanent: false,
        },
      ];
