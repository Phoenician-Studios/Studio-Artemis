// Tests that need the local Stripe stand-in. Production builds ignore
// STRIPE_API_URL, so these only run against the dev server, not the Worker.
export const stripeStandInTag = "@stripe-stand-in";
