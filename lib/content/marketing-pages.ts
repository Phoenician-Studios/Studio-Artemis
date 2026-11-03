import { routes } from "@/lib/routes";

export type MarketingPageContent = {
  path: string;
  title: string;
  eyebrow: string;
  heading: string;
  description: string;
};

export const servicesPage = {
  path: routes.services,
  title: "Services",
  eyebrow: "Services",
  heading: "Websites, apps and AI assistants, built to fit",
  description:
    "From a $250 landing page to a full web or mobile platform, we design, build and launch it, then keep it running.",
} as const satisfies MarketingPageContent;

export const workPage = {
  path: routes.work,
  title: "Work",
  eyebrow: "Work",
  heading: "Products we designed, built and launched",
  description:
    "Community platforms, local service businesses, restaurants and cafés. Real projects for real clients.",
} as const satisfies MarketingPageContent;

export const aiAssistantsPage = {
  path: routes.aiAssistants,
  title: "AI assistants",
  eyebrow: "AI assistants",
  heading: "An assistant that answers when you can't",
  description:
    "AI phone and chat assistants that answer customer questions, take bookings and pass hot leads to you, around the clock.",
} as const satisfies MarketingPageContent;

export const pricingPage = {
  path: routes.pricing,
  title: "Pricing",
  eyebrow: "Pricing",
  heading: "Pricing you can plan around",
  description:
    "Fixed quotes for every project, so you know the cost before we start. Pick a starting point and add what you need.",
} as const satisfies MarketingPageContent;
