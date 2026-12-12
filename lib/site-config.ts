import {
  BanknotesIcon,
  ClipboardDocumentListIcon,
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
    "Custom websites, web apps and mobile platforms, connected to AI phone and chat assistants.",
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
} as const;

export const mainNavLinks: readonly NavLink[] = [
  { label: "Services", href: routes.services },
  { label: "Projects", href: routes.work },
  { label: "AI assistants", href: routes.aiAssistants },
  { label: "Blog", href: routes.blog },
];

export const startProjectLink: NavLink = {
  label: "Start a project",
  href: routes.startProject,
};

export const legalNavLinks: readonly NavLink[] = [
  { label: "Privacy Policy", href: routes.privacy },
  { label: "Terms of Service", href: routes.terms },
];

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
  {
    label: "Work items",
    href: routes.portalWorkItems,
    icon: ClipboardDocumentListIcon,
  },
  { label: "Demos", href: routes.portalDemos, icon: PlayCircleIcon },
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
  {
    label: "Work items",
    href: routes.adminWorkItems,
    icon: ClipboardDocumentListIcon,
  },
  { label: "Calls", href: routes.adminCalls, icon: PhoneIcon },
  { label: "Demo access", href: routes.adminDemoAccess, icon: KeyIcon },
];
