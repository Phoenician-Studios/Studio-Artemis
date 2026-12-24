import {
  extraPagePriceCents,
  includedPages,
  monthlyItems,
  oneTimeItems,
  packagePartsCents,
  packagePriceCents,
  packageSavingsCents,
} from "@/lib/content/price-list";
import type { Question } from "@/lib/content/questions";
import { formatUsd } from "@/lib/format/currency";
import { installmentCount } from "@/lib/pricing/installments";
import type { StartingPointId } from "@/lib/pricing/price-selection";

const usd = {
  package: formatUsd(packagePriceCents),
  parts: formatUsd(packagePartsCents),
  savings: formatUsd(packageSavingsCents),
  extraPage: formatUsd(extraPagePriceCents),
  googleBusiness: formatUsd(oneTimeItems["google-business"].priceCents),
  website: formatUsd(oneTimeItems.website.priceCents),
  analytics: formatUsd(oneTimeItems.analytics.priceCents),
  googleAds: formatUsd(oneTimeItems["google-ads"].priceCents),
  dashboard: formatUsd(oneTimeItems["admin-dashboard"].priceCents),
  logo: formatUsd(oneTimeItems.logo.priceCents),
  payments: formatUsd(oneTimeItems["online-payments"].priceCents),
  hosting: formatUsd(monthlyItems.hosting.priceCents),
  receptionist: formatUsd(monthlyItems["ai-assistant"].priceCents),
  receptionistSetup: formatUsd(monthlyItems["ai-assistant"].setupCents ?? 0),
  adsManagement: formatUsd(monthlyItems["ads-management"].priceCents),
  carePro: formatUsd(monthlyItems["care-pro"].priceCents),
};

export type TitledText = { title: string; description: string };

export const packageParts: readonly TitledText[] = [
  {
    title: "Google Business Profile",
    description:
      "Claimed or created, taken through Google verification and filled in",
  },
  {
    title: "Marketing website",
    description:
      "Landing page with About us, services page and booking page, plus a booking form that pops up from any page",
  },
  {
    title: "Analytics setup",
    description:
      "Calls, forms and bookings counted, with a plain-language report",
  },
  {
    title: "Google Ads setup",
    description:
      "Account in your name and your first local campaign. You choose what to spend.",
  },
];

export const packageSavingsNote = `Bought separately, the same four parts add up to ${usd.parts}. The package saves you ${usd.savings}.`;

export type StartingPoint = {
  id: StartingPointId;
  isFrom?: boolean;
  badge?: string;
  summary: string;
  contents: readonly string[];
  pickLabel: string;
};

export const websiteContents: readonly string[] = [
  "Landing page with an About us section",
  "Services page",
  "Booking page",
  "Booking form that pops up from any page",
  "Every word written for you",
  "Local search basics",
];

export const startingPoints: readonly StartingPoint[] = [
  {
    id: "google-business",
    summary: "For businesses that need to show up on Google Search and Maps.",
    contents: [
      "Profile claimed or created, and taken through verification",
      "Categories, services, hours and service area",
      "Photos, description and first posts",
      "Review link and QR code",
      "Written steps so you can keep it current",
    ],
    pickLabel: "Start with Google Business",
  },
  {
    id: "package",
    badge: `Saves ${usd.savings}`,
    summary:
      "Google Business and a website, plus the two parts that bring people in and count them.",
    contents: [
      "Everything in Google Business",
      "Everything in the Marketing website, booking included",
      `Analytics setup, normally ${usd.analytics}`,
      `Google Ads setup, normally ${usd.googleAds}`,
    ],
    pickLabel: "Start with the package",
  },
  {
    id: "website",
    isFrom: true,
    summary: `A finished ${includedPages}-page site that takes bookings.`,
    contents: websiteContents,
    pickLabel: "Start with a website",
  },
];

export type WebsitePageId = "landing" | "services" | "booking";

export const websitePages: readonly {
  id: WebsitePageId;
  title: string;
  contents: readonly string[];
}[] = [
  {
    id: "landing",
    title: "Landing page",
    contents: [
      "What you do, where you work and how to reach you",
      "An About us section with your story and photos",
      "Your phone number, ready to tap",
    ],
  },
  {
    id: "services",
    title: "Services page",
    contents: [
      "Every service you offer, explained in plain words",
      "The towns you serve",
      "A Book now button beside each service",
    ],
  },
  {
    id: "booking",
    title: "Booking page",
    contents: [
      "Customers pick a service, a day and a time",
      "They leave a name, number and note",
      "Each booking goes to your email",
    ],
  },
];

/** Headings with the price in them, and without it while prices are hidden. */
export const websiteDetailsHeadings = (showPrices: boolean) =>
  showPrices
    ? {
        details: `What a ${usd.website} website gets you`,
        extras: `Also in the ${usd.website}`,
      }
    : { details: "What your website includes", extras: "Also included" };

export const websiteExtras: readonly string[] = [
  "Every word written for you, after one conversation",
  "Designed for phones first, then bigger screens",
  "Tap-to-call and a contact form",
  "Page titles, town names and a map for local search",
  "Launched on our servers, with a security certificate",
  "Every form tested, and a walkthrough at the end",
];

export const domainPriceDetails =
  "Most names ending in .com cost $12 to $25 a year. Other endings can cost more. A short or popular name, or one somebody already owns, can cost hundreds of dollars or more to buy. We check the price with you before you buy.";

export const websiteExtraCosts: readonly { name: string; price: string }[] = [
  {
    name: `Pages after the first ${includedPages}`,
    price: `${usd.extraPage} each`,
  },
  { name: "Admin dashboard", price: usd.dashboard },
  { name: "Online payments", price: `from ${usd.payments}` },
  { name: "Brand logo", price: usd.logo },
  { name: "Hosting on our servers", price: `${usd.hosting}/mo` },
  { name: "Care Pro, if you want ongoing help", price: `${usd.carePro}/mo` },
];

export type MonthlyCost = TitledText & { price: string; terms: string };

export const monthlyCosts: readonly MonthlyCost[] = [
  {
    title: "Website hosting",
    description: monthlyItems.hosting.description,
    price: `${usd.hosting}/mo`,
    terms: "With every website",
  },
  {
    title: "Care Pro",
    description: `Content updates, 2 custom features a month (up to one hour of work each) and custom reports, plus your hosting. It replaces the ${usd.hosting} fee. Without the plan, a one-off custom feature costs $79 an hour.`,
    price: `${usd.carePro}/mo`,
    terms: "Optional",
  },
  {
    title: "Google Ads management",
    description:
      "We check searches, refresh ads and tell you what changed. For ad budgets up to $1,500 a month, which you pay to Google.",
    price: `${usd.adsManagement}/mo`,
    terms: "Optional",
  },
  {
    title: "AI phone receptionist",
    description: `Includes 200 call minutes a month, then $0.35 a minute. Setup is ${usd.receptionistSetup}, one time.`,
    price: `${usd.receptionist}/mo`,
    terms: "Needed while it answers",
  },
];

export const comparisonColumns = [
  `Complete package, ${usd.package}`,
  `Google Business, ${usd.googleBusiness}`,
  `Website, from ${usd.website}`,
] as const;

export const includedCell = "Included";

const withWebsite = "With a website";
const receptionistCell = `${usd.receptionistSetup} + ${usd.receptionist}/mo`;
const domainCell = "Extra, depends on the name";

/** One cell per comparison column, in the same order. */
export const comparisonRows: readonly {
  name: string;
  cells: readonly [string, string, string];
}[] = [
  {
    name: "Google Business Profile",
    cells: [includedCell, includedCell, usd.googleBusiness],
  },
  {
    name: "Website: landing page, services, booking",
    cells: [includedCell, usd.website, includedCell],
  },
  {
    name: "Booking form on every page",
    cells: [includedCell, withWebsite, includedCell],
  },
  {
    name: "Extra website pages",
    cells: [`${usd.extraPage} each`, withWebsite, `${usd.extraPage} each`],
  },
  {
    name: "Analytics setup",
    cells: [includedCell, usd.analytics, usd.analytics],
  },
  {
    name: "Google Ads setup",
    cells: [includedCell, usd.googleAds, usd.googleAds],
  },
  {
    name: "Admin dashboard",
    cells: [usd.dashboard, withWebsite, usd.dashboard],
  },
  { name: "Brand logo", cells: [usd.logo, usd.logo, usd.logo] },
  {
    name: "AI phone receptionist",
    cells: [receptionistCell, receptionistCell, receptionistCell],
  },
  {
    name: "Online payments",
    cells: [`from ${usd.payments}`, withWebsite, `from ${usd.payments}`],
  },
  { name: "Domain name", cells: [domainCell, "Not needed", domainCell] },
  {
    name: "Hosting on our servers",
    cells: [`${usd.hosting}/mo`, "Not needed", `${usd.hosting}/mo`],
  },
  {
    name: "Ad spend",
    cells: ["You pay Google", "You pay Google", "You pay Google"],
  },
];

export const priceQuestions: readonly Question[] = [
  {
    question: "Why does the website price say “from”?",
    answer: `${usd.website} covers a landing page with About us, a services page, a booking page and the pop-up booking form. Extra pages are ${usd.extraPage} each. A dashboard, logo or online payments add to that, and the calculator shows the total.`,
  },
  {
    question: "Can I pay in installments?",
    answer: `Yes. Split any setup price into ${installmentCount} monthly payments, with no interest and no added fees when you pay on time. The first payment is due before we start and is non-refundable. Hosting and other monthly services are billed separately.`,
  },
  {
    question: "Can I add or remove things later?",
    answer:
      "Yes, at any time. Add a dashboard, a page or a logo after launch for the same price. Optional monthly services stop at the end of the month you have paid for.",
  },
  {
    question: "Do I have to pay every month?",
    answer: `A website has one monthly cost, which is ${usd.hosting} for hosting. Care Pro, the AI receptionist and ads management are optional. Google Business on its own has no monthly cost.`,
  },
  {
    question: "Where does my website live?",
    answer: `On our servers. The ${usd.hosting} a month covers hosting, the security certificate, updates and backups. If you cancel hosting, the site goes offline at the end of the month you have paid for. Your domain name stays yours.`,
  },
  {
    question: "How much should I spend on ads?",
    answer:
      "That is your call. You choose a daily budget that you can change or pause at any time, and Google bills your card.",
  },
];
