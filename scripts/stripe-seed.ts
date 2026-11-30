// Creates the catalog's products and prices in a Stripe account, found by
// lookup key afterwards. Safe to re-run. Test keys by default; the live
// account needs the --live flag and a live key.
//
//   npm run stripe:seed             (reads STRIPE_SECRET_KEY from .env.local)
//   npm run stripe:seed -- --live
import { getServerEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe/client";
import {
  assertSeedKey,
  seedCatalog,
  type SeedMode,
} from "@/lib/stripe/seed-catalog";

const seedMode: SeedMode = process.argv.includes("--live") ? "live" : "test";

const main = async () => {
  assertSeedKey(getServerEnv().STRIPE_SECRET_KEY, seedMode);

  const { products, prices } = await seedCatalog(getStripe());
  for (const { productId, taxCode, outcome } of products) {
    console.log(`${outcome.padEnd(9)} ${productId} (${taxCode})`);
  }
  for (const { lookupKey, outcome } of prices) {
    console.log(`${outcome.padEnd(9)} ${lookupKey}`);
  }
};

// The package is CommonJS, so tsx can't run top-level await here.
main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
