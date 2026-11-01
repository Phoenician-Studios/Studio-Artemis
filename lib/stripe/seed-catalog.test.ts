// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogPrices } from "@/lib/stripe/catalog";
import { assertSeedKey, seedCatalog } from "@/lib/stripe/seed-catalog";

type StoredPrice = {
  id: string;
  lookup_key: string;
  product: string;
  unit_amount: number;
  currency: string;
  recurring: { interval: string } | null;
};

const storedPrice = (lookupKey: string): StoredPrice => {
  const price = catalogPrices.find((entry) => entry.lookupKey === lookupKey);
  if (!price) throw new Error(`No catalog price ${lookupKey}`);
  return {
    id: `price_${lookupKey}`,
    lookup_key: lookupKey,
    product: price.product.id,
    unit_amount: price.unitAmount,
    currency: "usd",
    recurring: price.interval ? { interval: price.interval } : null,
  };
};

const fakeStripe = ({
  productIds = [] as string[],
  prices = [] as StoredPrice[],
} = {}) => ({
  products: {
    list: vi.fn(async ({ ids }: { ids: string[] }) => ({
      data: productIds.filter((id) => ids.includes(id)).map((id) => ({ id })),
    })),
    create: vi.fn(async () => ({ id: "prod_new" })),
  },
  prices: {
    list: vi.fn(async ({ lookup_keys }: { lookup_keys: string[] }) => ({
      data: prices.filter(({ lookup_key }) => lookup_keys.includes(lookup_key)),
    })),
    create: vi.fn(async () => ({ id: "price_new" })),
  },
});

const everyProductId = [
  "studio_artemis_care_essential",
  "studio_artemis_care_pro",
  "studio_artemis_ai_assistant",
];

describe("assertSeedKey", () => {
  it("accepts a test-mode secret key in test mode", () => {
    expect(() => assertSeedKey("sk_test_abc", "test")).not.toThrow();
  });

  it.each([undefined, "", "sk_live_abc", "rk_live_abc", "pk_test_abc"])(
    "refuses %s in test mode",
    (key) => {
      expect(() => assertSeedKey(key, "test")).toThrow(/sk_test_/);
    },
  );

  it("accepts a live secret key only when live mode is asked for", () => {
    expect(() => assertSeedKey("sk_live_abc", "live")).not.toThrow();
  });

  it.each([undefined, "sk_test_abc", "rk_live_abc", "pk_live_abc"])(
    "refuses %s in live mode",
    (key) => {
      expect(() => assertSeedKey(key, "live")).toThrow(/sk_live_/);
    },
  );
});

describe("seedCatalog", () => {
  let stripe: ReturnType<typeof fakeStripe>;

  beforeEach(() => {
    stripe = fakeStripe();
  });

  it("creates every product and price in an empty account", async () => {
    const results = await seedCatalog(stripe);

    expect(results).toEqual([
      { lookupKey: "care_essential", outcome: "created" },
      { lookupKey: "care_pro", outcome: "created" },
      { lookupKey: "ai_assistant", outcome: "created" },
      { lookupKey: "ai_assistant_setup", outcome: "created" },
    ]);
    expect(stripe.products.create).toHaveBeenCalledTimes(3);
    expect(stripe.products.create).toHaveBeenCalledWith({
      id: "studio_artemis_care_pro",
      name: "Care Pro",
      description: "Care Essential plus monthly dev hours and reports.",
    });
    expect(stripe.prices.create).toHaveBeenCalledWith({
      product: "studio_artemis_care_pro",
      currency: "usd",
      unit_amount: 44900,
      lookup_key: "care_pro",
      recurring: { interval: "month" },
    });
    expect(stripe.prices.create).toHaveBeenCalledWith({
      product: "studio_artemis_ai_assistant",
      currency: "usd",
      unit_amount: 150000,
      lookup_key: "ai_assistant_setup",
    });
  });

  it("changes nothing on a second run", async () => {
    stripe = fakeStripe({
      productIds: everyProductId,
      prices: catalogPrices.map(({ lookupKey }) => storedPrice(lookupKey)),
    });

    const results = await seedCatalog(stripe);

    expect(results.every(({ outcome }) => outcome === "unchanged")).toBe(true);
    expect(stripe.products.create).not.toHaveBeenCalled();
    expect(stripe.prices.create).not.toHaveBeenCalled();
  });

  it("moves the lookup key to a new price when the amount changed", async () => {
    stripe = fakeStripe({
      productIds: everyProductId,
      prices: [
        ...catalogPrices.map(({ lookupKey }) => storedPrice(lookupKey)),
      ].map((price) =>
        price.lookup_key === "care_pro"
          ? { ...price, unit_amount: 39900 }
          : price,
      ),
    });

    const results = await seedCatalog(stripe);

    expect(results).toContainEqual({
      lookupKey: "care_pro",
      outcome: "replaced",
    });
    expect(stripe.prices.create).toHaveBeenCalledOnce();
    expect(stripe.prices.create).toHaveBeenCalledWith(
      expect.objectContaining({
        lookup_key: "care_pro",
        unit_amount: 44900,
        transfer_lookup_key: true,
      }),
    );
  });
});
