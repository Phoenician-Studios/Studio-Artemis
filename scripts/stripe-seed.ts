// Creates the catalog's products and prices in a Stripe test account, found
// by lookup key afterwards. Safe to re-run; it refuses live keys.
//
//   npm run stripe:seed   (reads STRIPE_SECRET_KEY from .env.local)
import { getServerEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe/client";
import { assertTestModeKey, seedCatalog } from "@/lib/stripe/seed-catalog";

const main = async () => {
  assertTestModeKey(getServerEnv().STRIPE_SECRET_KEY);

  const results = await seedCatalog(getStripe());
  for (const { lookupKey, outcome } of results) {
    console.log(`${outcome.padEnd(9)} ${lookupKey}`);
  }
};

// The package is CommonJS, so tsx can't run top-level await here.
main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
