// Stores the custom monthly plans Stripe holds, so plans set up before the
// admin could manage them (including guests') show on their request page.
// Uses the same mapping as the webhook, and a newer webhook event still wins.
// Safe to re-run.
//
//   npm run stripe:sync-plans   (reads STRIPE_SECRET_KEY and Firebase
//                               credentials from .env.local)
import { getStripeWebhookService } from "@/lib/services/stripe-webhook-service";

const main = async () => {
  const { synced } = await getStripeWebhookService().syncCustomPlans();
  console.log(`Synced ${synced} custom monthly plan(s).`);
};

// The package is CommonJS, so tsx can't run top-level await here.
main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
