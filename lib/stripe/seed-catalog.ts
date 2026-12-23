import "server-only";
import type Stripe from "stripe";
import {
  billingCurrency,
  catalogPrices,
  type CatalogPrice,
  type CatalogProduct,
} from "@/lib/stripe/catalog";

// Exclusive: tax, where it applies, is added on top of the listed price.
// Stripe can't change a price's tax behavior later, so it is set up front.
const catalogTaxBehavior = "exclusive";

// What the seed reads back from Stripe, kept structural so tests can fake it.
type StoredPrice = {
  unit_amount: number | null;
  currency: string;
  recurring: { interval: string } | null;
  product: string | { id: string };
  tax_behavior: string | null;
};

type StoredProduct = {
  id: string;
  name: string;
  description: string | null;
  tax_code?: string | { id: string } | null;
};

export type SeedStripeApi = {
  products: {
    list: (params: { ids: string[] }) => Promise<{ data: StoredProduct[] }>;
    create: (params: Stripe.ProductCreateParams) => Promise<unknown>;
    update: (
      id: string,
      params: Stripe.ProductUpdateParams,
    ) => Promise<unknown>;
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

export type ProductSeedOutcome = "created" | "unchanged" | "updated";

export type ProductSeedResult = {
  productId: string;
  taxCode: string;
  outcome: ProductSeedOutcome;
};

export type CatalogSeedResult = {
  products: ProductSeedResult[];
  prices: SeedResult[];
};

export type SeedMode = "test" | "live";

// Seeding the live account has to be asked for explicitly, so a stray live
// key in .env.local can't create live prices by mistake.
export const assertSeedKey = (
  secretKey: string | undefined,
  mode: SeedMode,
) => {
  const prefix = `sk_${mode}_`;
  if (!secretKey?.startsWith(prefix)) {
    throw new Error(
      `Refusing to run: STRIPE_SECRET_KEY must be a ${mode}-mode secret key (${prefix}...).`,
    );
  }
};

const idOf = (value: string | { id: string }) =>
  typeof value === "string" ? value : value.id;

const isCoded = (stored: StoredProduct, { taxCode }: CatalogProduct) =>
  stored.tax_code != null && idOf(stored.tax_code) === taxCode;

// Products made before tax codes existed fall back to the account's preset
// code, so a re-run codes them in place. A name or description changes only
// from wording an earlier seed wrote: any other is the owner's edit.
const outdatedFields = (
  stored: StoredProduct,
  product: CatalogProduct,
): Stripe.ProductUpdateParams => ({
  ...(!isCoded(stored, product) && { tax_code: product.taxCode }),
  ...(product.formerName !== undefined &&
    stored.name === product.formerName && { name: product.name }),
  ...(product.formerDescription !== undefined &&
    stored.description === product.formerDescription && {
      description: product.description,
    }),
});

const ensureProduct = async (
  stripe: SeedStripeApi,
  product: CatalogProduct,
): Promise<ProductSeedResult> => {
  const result = (outcome: ProductSeedOutcome): ProductSeedResult => ({
    productId: product.id,
    taxCode: product.taxCode,
    outcome,
  });

  const { data: existing } = await stripe.products.list({ ids: [product.id] });
  const [stored] = existing;
  if (!stored) {
    await stripe.products.create({
      id: product.id,
      name: product.name,
      description: product.description,
      tax_code: product.taxCode,
    });
    return result("created");
  }
  const updates = outdatedFields(stored, product);
  if (Object.keys(updates).length === 0) return result("unchanged");

  await stripe.products.update(product.id, updates);
  return result("updated");
};

const matchesCatalog = (stored: StoredPrice, price: CatalogPrice) =>
  stored.unit_amount === price.unitAmount &&
  stored.currency === billingCurrency &&
  stored.recurring?.interval === price.interval &&
  stored.tax_behavior === catalogTaxBehavior &&
  idOf(stored.product) === price.product.id;

// Prices are immutable in Stripe, so a changed amount or tax behavior gets a
// new price that takes over the lookup key; existing subscriptions keep the
// old one.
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
    recurring: { interval: price.interval },
    tax_behavior: catalogTaxBehavior,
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
): Promise<CatalogSeedResult> => {
  const products: ProductSeedResult[] = [];
  for (const { product } of catalogPrices) {
    products.push(await ensureProduct(stripe, product));
  }

  const prices: SeedResult[] = [];
  for (const price of catalogPrices) {
    prices.push(await ensurePrice(stripe, price));
  }
  return { products, prices };
};
