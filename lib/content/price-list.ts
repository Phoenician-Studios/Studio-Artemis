import type { ServiceId } from "@/lib/types/models";

export const oneTimeItemIds = [
  "google-business",
  "website",
  "analytics",
  "google-ads",
  "admin-dashboard",
  "logo",
  "online-payments",
] as const;

export const monthlyItemIds = [
  "hosting",
  "ai-assistant",
  "ads-management",
  "care-pro",
] as const;

export type OneTimeItemId = (typeof oneTimeItemIds)[number];
export type MonthlyItemId = (typeof monthlyItemIds)[number];
export type PriceItemId = OneTimeItemId | MonthlyItemId;

export type PriceItem = {
  id: PriceItemId;
  name: string;
  description: string;
  /** Once or a month, depending on which list the item is in. */
  priceCents: number;
  /** A monthly item's one-time setup. */
  setupCents?: number;
  /** The exact price depends on the job. */
  isFrom?: boolean;
  needsWebsite?: boolean;
  /** Longer details behind an info icon. */
  info?: string;
  /** The matching service on a project request, when there is one. */
  service?: ServiceId;
};

export const packagePriceCents = 129_900;
export const extraPagePriceCents = 9_900;
export const includedPages = 3;
export const maxPages = 20;

/** What the package holds, each also sold on its own. */
export const packageItemIds = [
  "google-business",
  "website",
  "analytics",
  "google-ads",
] as const satisfies readonly OneTimeItemId[];

export const oneTimeItems: Record<OneTimeItemId, PriceItem> = {
  "google-business": {
    id: "google-business",
    name: "Google Business Profile",
    description:
      "Your listing on Google Search and Maps, claimed and filled in.",
    priceCents: 59_900,
    service: "google-business",
  },
  website: {
    id: "website",
    name: "Marketing website",
    description:
      "Landing page with About us, services page, booking page and pop-up booking form.",
    priceCents: 59_900,
    service: "website",
  },
  analytics: {
    id: "analytics",
    name: "Analytics setup",
    description:
      "Counts calls, forms and bookings, and shows where they came from.",
    priceCents: 14_900,
    service: "analytics",
  },
  "google-ads": {
    id: "google-ads",
    name: "Google Ads setup",
    description: "An account in your name and your first local campaign.",
    priceCents: 29_900,
    service: "google-ads",
  },
  "admin-dashboard": {
    id: "admin-dashboard",
    name: "Admin dashboard",
    description:
      "A private page to manage leads, bookings, stock and website content.",
    priceCents: 29_900,
    needsWebsite: true,
    service: "admin-dashboard",
  },
  logo: {
    id: "logo",
    name: "Brand logo",
    description:
      "Three ideas, two rounds of changes, and files for signs, shirts and social media.",
    priceCents: 14_900,
    service: "logo",
  },
  "online-payments": {
    id: "online-payments",
    name: "Online payments",
    description: "Take deposits or full payment by card on your site.",
    priceCents: 29_900,
    isFrom: true,
    needsWebsite: true,
  },
};

export const monthlyItems: Record<MonthlyItemId, PriceItem> = {
  hosting: {
    id: "hosting",
    name: "Website hosting",
    description:
      "Your site on our servers, with a security certificate, updates and backups.",
    priceCents: 900,
    needsWebsite: true,
  },
  "ai-assistant": {
    id: "ai-assistant",
    name: "AI phone receptionist",
    description:
      "Answers day and night. 200 call minutes a month, then $0.35 a minute.",
    priceCents: 9_900,
    setupCents: 29_900,
    service: "ai-assistant",
  },
  "ads-management": {
    id: "ads-management",
    name: "Google Ads management",
    description:
      "We check searches and refresh ads. For ad budgets up to $1,500 a month.",
    priceCents: 19_900,
    service: "google-ads",
  },
  "care-pro": {
    id: "care-pro",
    name: "Care Pro",
    description:
      "Content updates, custom feature requests and custom reports. Hosting is included.",
    priceCents: 7_900,
    needsWebsite: true,
    info: "Care Pro covers 2 custom features a month, up to one hour of work each. We quote anything bigger first. Without the plan, a one-off custom feature costs $79 an hour.",
  },
};

const sumOfParts = packageItemIds.reduce(
  (total, id) => total + oneTimeItems[id].priceCents,
  0,
);

/** The package's four parts bought one by one. */
export const packagePartsCents = sumOfParts;
export const packageSavingsCents = sumOfParts - packagePriceCents;
