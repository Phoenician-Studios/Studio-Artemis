import { routes } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";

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
  heading: "Six things we set up, explained in full",
  description:
    "A website, Google Business Profile, Google Ads, analytics, an admin dashboard and an AI phone receptionist: what each one is, what we do and what you have at the end.",
} as const satisfies MarketingPageContent;

export const websiteDesignPage = {
  path: routes.websiteDesign,
  title: `Website design in ${siteConfig.location}`,
  eyebrow: "Website design",
  heading: `Websites for small businesses near ${siteConfig.location}`,
  description: `We design, write and build websites for contractors, home services and other small businesses in ${siteConfig.location} and across Calhoun County, so customers can see what you do and call or book from their phone.`,
} as const satisfies MarketingPageContent;

export const pricingPage = {
  path: routes.pricing,
  title: "Pricing",
  eyebrow: "Pricing",
  heading: "See your price before you call",
  description:
    "Setup is a one-time price. Add or remove anything below and watch the total change, then get it in writing before we start.",
} as const satisfies MarketingPageContent;

export const contactPage = {
  path: routes.contact,
  title: "Contact us",
  eyebrow: "Contact",
  heading: "Tell us about your business",
  description:
    "Send a message, call or email. You will be talking to the people who do the work, and we reply within one business day.",
} as const satisfies MarketingPageContent;

export const workPage = {
  path: routes.work,
  title: "Projects",
  eyebrow: "Projects",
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
