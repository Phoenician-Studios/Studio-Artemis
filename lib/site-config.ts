import {
  ArrowPathIcon,
  BanknotesIcon,
  Cog6ToothIcon,
  CreditCardIcon,
  InboxStackIcon,
  KeyIcon,
  PhoneIcon,
  PlayCircleIcon,
  Squares2X2Icon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import type { IconComponent } from "@/lib/content/types";
import { routes } from "@/lib/routes";

export type NavLink = {
  label: string;
  href: string;
};

export const siteConfig = {
  name: "Studio Artemis",
  legalName: "Studio Artemis LLC",
  description:
    "Websites, Google Business Profiles, Google Ads, analytics, admin dashboards and AI phone receptionists, set up for small businesses.",
  email: "hello@studioartemis.io",
  phone: {
    display: "(256) 581-1214",
    e164: "+12565811214",
    href: "tel:+12565811214",
  },
  location: "Jacksonville, Alabama",
  // A service-area business: the city and state only, never a street.
  address: { locality: "Jacksonville", region: "AL", country: "US" },
  // Public profiles of the business (Google Business Profile share link,
  // LinkedIn, ...), so search engines can tie them to this site.
  profileUrls: ["https://share.google/6gpOGyd7di0lJWIo0"],
  areaServed: "US",
  registration:
    "Studio Artemis LLC is a limited liability company registered in the State of Alabama.",
  trademarkNotice:
    "Google Business Profile, Google Ads and Google Analytics are products of Google. Studio Artemis is an independent company.",
} as const;

const pricingLink: NavLink = { label: "Pricing", href: routes.pricing };

export const mainNavLinks = (showPricing: boolean): readonly NavLink[] => [
  { label: "Services", href: routes.services },
  { label: "Projects", href: routes.work },
  ...(showPricing ? [pricingLink] : []),
  { label: "Blog", href: routes.blog },
];

export const startProjectLink: NavLink = {
  label: "Start a project",
  href: routes.contact,
};

// The same form as "Start a project", worded for visitors who aren't clients yet.
export const contactLink: NavLink = {
  label: "Contact us",
  href: routes.contact,
};

export const legalNavLinks: readonly NavLink[] = [
  { label: "Privacy Policy", href: routes.privacy },
  { label: "Terms of Service", href: routes.terms },
];

// The page for local outreach, linked beside the main menu's own pages.
export const websiteDesignLink: NavLink = {
  label: `Website design in ${siteConfig.location}`,
  href: routes.websiteDesign,
};

// Sidebar links in the portal and admin. A link stays current on the pages
// nested under it unless it is `exact`, like an overview that parents them all.
// `currentUnder` keeps an exact link current on pages under another path.
export type AppNavLink = NavLink & {
  icon: IconComponent;
  exact?: boolean;
  currentUnder?: string;
};

export const portalNavLinks: readonly AppNavLink[] = [
  { label: "Overview", href: routes.portal, icon: Squares2X2Icon, exact: true },
  { label: "Requests", href: routes.portalRequests, icon: InboxStackIcon },
  { label: "Demos", href: routes.portalDemos, icon: PlayCircleIcon },
  {
    label: "Monthly services",
    href: routes.portalServices,
    icon: ArrowPathIcon,
  },
  { label: "Payments", href: routes.portalPayments, icon: BanknotesIcon },
  { label: "Billing", href: routes.portalBilling, icon: CreditCardIcon },
];

export const adminNavLinks: readonly AppNavLink[] = [
  // The request list is the admin home, so it can't parent the other pages.
  {
    label: "Requests",
    href: routes.admin,
    icon: InboxStackIcon,
    exact: true,
    currentUnder: routes.adminRequests,
  },
  { label: "Clients", href: routes.adminClients, icon: UsersIcon },
  { label: "Calls", href: routes.adminCalls, icon: PhoneIcon },
  { label: "Demo access", href: routes.adminDemoAccess, icon: KeyIcon },
  { label: "Settings", href: routes.adminSettings, icon: Cog6ToothIcon },
];
