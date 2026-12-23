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
  tax_behavior: string | null;
};

type StoredProduct = {
  id: string;
  name: string;
  description: string | null;
  tax_code: string | null;
};

const codedProduct = (id: string): StoredProduct => {
  const price = catalogPrices.find(({ product }) => product.id === id);
  if (!price) throw new Error(`No catalog product ${id}`);
  const { name, description, taxCode } = price.product;
  return { id, name, description, tax_code: taxCode };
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
    tax_behavior: "exclusive",
  };
};

const fakeStripe = ({
  products = [] as StoredProduct[],
  prices = [] as StoredPrice[],
} = {}) => ({
  products: {
    list: vi.fn(async ({ ids }: { ids: string[] }) => ({
      data: products.filter(({ id }) => ids.includes(id)),
    })),
    create: vi.fn(async () => ({ id: "prod_new" })),
    update: vi.fn(async () => ({ id: "prod_updated" })),
  },
  prices: {
    list: vi.fn(async ({ lookup_keys }: { lookup_keys: string[] }) => ({
      data: prices.filter(({ lookup_key }) => lookup_keys.includes(lookup_key)),
    })),
    create: vi.fn(async () => ({ id: "price_new" })),
  },
});

const everyProductId = [
  "studio_artemis_website_hosting",
  "studio_artemis_care_pro",
  "studio_artemis_ai_assistant",
  "studio_artemis_ads_management",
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

    expect(results.prices).toEqual([
      { lookupKey: "website_hosting", outcome: "created" },
      { lookupKey: "care_pro", outcome: "created" },
      { lookupKey: "ai_assistant", outcome: "created" },
      { lookupKey: "ads_management", outcome: "created" },
    ]);
    expect(stripe.products.create).toHaveBeenCalledTimes(4);
    expect(stripe.products.create).toHaveBeenCalledWith({
      id: "studio_artemis_care_pro",
      name: "Care Pro",
      description:
        "Content updates, 2 custom features a month and custom reports. Website hosting is included.",
      tax_code: "txcd_10701100",
    });
    expect(stripe.prices.create).toHaveBeenCalledWith({
      product: "studio_artemis_care_pro",
      currency: "usd",
      unit_amount: 7900,
      lookup_key: "care_pro",
      recurring: { interval: "month" },
      tax_behavior: "exclusive",
    });
  });

  it("changes nothing on a second run", async () => {
    stripe = fakeStripe({
      products: everyProductId.map(codedProduct),
      prices: catalogPrices.map(({ lookupKey }) => storedPrice(lookupKey)),
    });

    const results = await seedCatalog(stripe);

    expect(
      [...results.products, ...results.prices].every(
        ({ outcome }) => outcome === "unchanged",
      ),
    ).toBe(true);
    expect(stripe.products.create).not.toHaveBeenCalled();
    expect(stripe.products.update).not.toHaveBeenCalled();
    expect(stripe.prices.create).not.toHaveBeenCalled();
  });

  it("moves the lookup key to a new price when the amount changed", async () => {
    stripe = fakeStripe({
      products: everyProductId.map(codedProduct),
      prices: [
        ...catalogPrices.map(({ lookupKey }) => storedPrice(lookupKey)),
      ].map((price) =>
        price.lookup_key === "care_pro"
          ? { ...price, unit_amount: 44900 }
          : price,
      ),
    });

    const results = await seedCatalog(stripe);

    expect(results.prices).toContainEqual({
      lookupKey: "care_pro",
      outcome: "replaced",
    });
    expect(stripe.prices.create).toHaveBeenCalledOnce();
    expect(stripe.prices.create).toHaveBeenCalledWith(
      expect.objectContaining({
        lookup_key: "care_pro",
        unit_amount: 7900,
        transfer_lookup_key: true,
      }),
    );
  });

  it("codes products created before tax codes, keeping their copy", async () => {
    stripe = fakeStripe({
      products: everyProductId.map((id) => ({
        ...codedProduct(id),
        tax_code: "txcd_10000000",
      })),
      prices: catalogPrices.map(({ lookupKey }) => storedPrice(lookupKey)),
    });

    const results = await seedCatalog(stripe);

    expect(results.products).toContainEqual({
      productId: "studio_artemis_ai_assistant",
      taxCode: "txcd_10105002",
      outcome: "updated",
    });
    expect(stripe.products.update).toHaveBeenCalledTimes(4);
    expect(stripe.products.update).toHaveBeenCalledWith(
      "studio_artemis_ai_assistant",
      {
        tax_code: "txcd_10105002",
      },
    );
  });

  it("rewords a product still carrying an earlier seed's copy", async () => {
    stripe = fakeStripe({
      products: everyProductId.map((id) =>
        id === "studio_artemis_ai_assistant"
          ? {
              ...codedProduct(id),
              name: "AI Assistant",
              description:
                "A hosted phone or chat assistant trained on your business.",
            }
          : codedProduct(id),
      ),
      prices: catalogPrices.map(({ lookupKey }) => storedPrice(lookupKey)),
    });

    await seedCatalog(stripe);

    expect(stripe.products.update).toHaveBeenCalledOnce();
    expect(stripe.products.update).toHaveBeenCalledWith(
      "studio_artemis_ai_assistant",
      {
        name: "AI phone receptionist",
        description:
          "Answers your calls day and night. 200 call minutes a month, then $0.35 a minute.",
      },
    );
  });

  it("keeps wording the owner edited in Stripe", async () => {
    stripe = fakeStripe({
      products: everyProductId.map((id) => ({
        ...codedProduct(id),
        name: "My own name",
        description: "My own words.",
      })),
      prices: catalogPrices.map(({ lookupKey }) => storedPrice(lookupKey)),
    });

    await seedCatalog(stripe);

    expect(stripe.products.update).not.toHaveBeenCalled();
  });

  it("replaces a price that has no tax behavior, so tax is added on top", async () => {
    stripe = fakeStripe({
      products: everyProductId.map(codedProduct),
      prices: catalogPrices.map(({ lookupKey }) => ({
        ...storedPrice(lookupKey),
        tax_behavior: "unspecified",
      })),
    });

    const results = await seedCatalog(stripe);

    expect(results.prices.every(({ outcome }) => outcome === "replaced")).toBe(
      true,
    );
    expect(stripe.prices.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tax_behavior: "exclusive",
        transfer_lookup_key: true,
      }),
    );
  });
});
