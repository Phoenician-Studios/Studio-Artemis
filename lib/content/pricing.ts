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
    name: "Launch",
    description: "For small businesses that need a professional site, fast.",
    price: "$3,500",
    priceQualifier: " starting",
    features: [
      "Up to 6 custom pages",
      "Mobile-first, SEO basics",
      "Contact and quote forms",
      "2–4 week delivery",
    ],
    ctaLabel: "Get a quote",
  },
  {
    name: "Growth",
    description: "A custom web app or site plus an AI assistant.",
    price: "$9,500",
    priceQualifier: " starting",
    features: [
      "Accounts, dashboards, payments",
      "AI chat assistant included",
      "CMS and integrations",
      "6–10 week delivery",
    ],
    ctaLabel: "Get a quote",
    highlight: "Most popular",
  },
  {
    name: "Platform",
    description: "Full products: web plus iOS and Android apps.",
    price: "$25k",
    priceQualifier: "+ custom",
    features: [
      "Web app + mobile apps",
      "AI phone and chat assistants",
      "App Store launch support",
      "Dedicated roadmap",
    ],
    ctaLabel: "Talk to us",
  },
];

// [X] is the design's placeholder until the included minutes are decided.
export const pricingAddOns: readonly PricingAddOn[] = [
  {
    title: "AI Assistant add-on",
    description:
      "$1,500 setup + $249/mo. Phone or chat, trained on your business, usage included up to [X] minutes.",
  },
  {
    title: "Care plans",
    description:
      "Essential $149/mo (hosting, updates, backups) · Pro $449/mo (adds monthly dev hours and reports).",
  },
];
