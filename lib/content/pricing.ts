import { monthlyPriceOf } from "@/lib/content/plan-offers";

export type PricingTier = {
  name: string;
  description: string;
  price: string;
  priceQualifier: string;
  features: readonly string[];
  ctaLabel: string;
  /** Badge text for the recommended tier, which also gets the accent styling. */
  highlight?: string;
};

export type PricingAddOn = {
  title: string;
  description: string;
};

export const pricingTiers: readonly PricingTier[] = [
  {
    name: "Landing page",
    description:
      "One clean page that tells people who you are and how to reach you.",
    price: "$250",
    priceQualifier: "one time",
    features: [
      "Single scrolling page",
      "Looks right on every phone",
      "Contact form and tap-to-call",
      "Live in about a week",
    ],
    ctaLabel: "Get started",
  },
  {
    name: "Business site",
    description:
      "A complete website for a local business that wants more calls.",
    price: "$750",
    priceQualifier: "starting",
    features: [
      "Up to 5 pages",
      "Google Business Profile setup",
      "Quote or booking form",
      "Local SEO basics",
      "2–3 week delivery",
    ],
    ctaLabel: "Get a quote",
    highlight: "Most popular",
  },
  {
    name: "Web app",
    description:
      "Accounts, payments or a customer portal, plus an AI chat assistant.",
    price: "$2,500",
    priceQualifier: "starting",
    features: [
      "Accounts, dashboards, payments",
      "AI chat assistant included",
      "CMS and integrations",
      "4–8 week delivery",
    ],
    ctaLabel: "Get a quote",
  },
  {
    name: "Custom platform",
    description: "Full products: a web app plus iOS and Android apps.",
    price: "$7,500",
    priceQualifier: "starting",
    features: [
      "Web app + mobile apps",
      "AI phone and chat assistants",
      "App Store launch support",
      "Dedicated roadmap",
    ],
    ctaLabel: "Talk to us",
  },
];

export const tierPrice = (name: string): string => {
  const tier = pricingTiers.find((candidate) => candidate.name === name);
  if (!tier) throw new Error(`No pricing tier named ${name}.`);
  return tier.price;
};

// Monthly prices come from the Stripe catalog so the page matches Checkout.
export const pricingAddOns: readonly PricingAddOn[] = [
  {
    title: "Pay monthly",
    description: `$0 down, then ${monthlyPriceOf("website_monthly")} for 12 months: a Business site with hosting and care included. It's yours to keep after month 12.`,
  },
  {
    title: "Care plans",
    description: `Essential ${monthlyPriceOf("care_essential")} (hosting, updates, backups) · Pro ${monthlyPriceOf("care_pro")} (adds monthly dev hours and reports).`,
  },
  {
    title: "AI Assistant add-on",
    description: `${monthlyPriceOf("ai_assistant")}, no setup fee. Answers your phone or website chat, trained on your business.`,
  },
];
