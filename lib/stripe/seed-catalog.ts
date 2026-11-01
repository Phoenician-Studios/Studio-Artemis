import "server-only";
import type Stripe from "stripe";
import {
  billingCurrency,
  catalogPlans,
  catalogPrices,
  type CatalogPrice,
  type CatalogProduct,
} from "@/lib/stripe/catalog";

// What the seed reads back from Stripe, kept structural so tests can fake it.
type StoredPrice = {
  unit_amount: number | null;
  currency: string;
  recurring: { interval: string } | null;
  product: string | { id: string };
};

export type SeedStripeApi = {
  products: {
    list: (params: { ids: string[] }) => Promise<{ data: { id: string }[] }>;
    create: (params: Stripe.ProductCreateParams) => Promise<unknown>;
  };
  prices: {
    list: (params: {
      lookup_keys: string[];
      active: boolean;
    }) => Promise<{ data: StoredPrice[] }>;
    create: (params: Stripe.PriceCreateParams) => Promise<unknown>;
  };
};

export type SeedOutcome = "created" | "unchanged" | "replaced";

export type SeedResult = { lookupKey: string; outcome: SeedOutcome };

// A guard against seeding test prices into the live account by mistake.
export const assertTestModeKey = (secretKey: string | undefined) => {
  if (!secretKey?.startsWith("sk_test_")) {
    throw new Error(
      "Refusing to run: STRIPE_SECRET_KEY must be a test-mode secret key (sk_test_...).",
    );
  }
};

const ensureProduct = async (
  stripe: SeedStripeApi,
  product: CatalogProduct,
) => {
  const { data: existing } = await stripe.products.list({ ids: [product.id] });
  if (existing.length > 0) return;

  await stripe.products.create({
    id: product.id,
    name: product.name,
    description: product.description,
  });
};

const productIdOf = (product: StoredPrice["product"]) =>
  typeof product === "string" ? product : product.id;

const matchesCatalog = (stored: StoredPrice, price: CatalogPrice) =>
  stored.unit_amount === price.unitAmount &&
  stored.currency === billingCurrency &&
  stored.recurring?.interval === price.interval &&
  productIdOf(stored.product) === price.product.id;

// Prices are immutable in Stripe, so a changed amount gets a new price that
// takes over the lookup key; existing subscriptions keep the old one.
const ensurePrice = async (
  stripe: SeedStripeApi,
  price: CatalogPrice,
): Promise<SeedResult> => {
  const { data: stored } = await stripe.prices.list({
    lookup_keys: [price.lookupKey],
    active: true,
  });
  const [current] = stored;
  if (current && matchesCatalog(current, price)) {
    return { lookupKey: price.lookupKey, outcome: "unchanged" };
  }

  await stripe.prices.create({
    product: price.product.id,
    currency: billingCurrency,
    unit_amount: price.unitAmount,
    lookup_key: price.lookupKey,
    ...(price.interval && { recurring: { interval: price.interval } }),
    ...(current && { transfer_lookup_key: true }),
  });
  return {
    lookupKey: price.lookupKey,
    outcome: current ? "replaced" : "created",
  };
};

// Safe to re-run: products are found by their fixed ids, prices by lookup key.
export const seedCatalog = async (
  stripe: SeedStripeApi,
): Promise<SeedResult[]> => {
  for (const { product } of Object.values(catalogPlans)) {
    await ensureProduct(stripe, product);
  }

  const results: SeedResult[] = [];
  for (const price of catalogPrices) {
    results.push(await ensurePrice(stripe, price));
  }
  return results;
};
