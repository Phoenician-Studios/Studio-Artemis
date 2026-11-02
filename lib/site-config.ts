import {
  ArrowTopRightOnSquareIcon,
  CreditCardIcon,
  InboxStackIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
import type { IconComponent } from "@/lib/content/types";
import { homeSectionHref, routes } from "@/lib/routes";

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
  phone: { display: "(256) 581-1214", href: "tel:+12565811214" },
  location: "Jacksonville, Alabama",
  registration:
    "Studio Artemis LLC is a limited liability company registered in the State of Alabama.",
} as const;

export const mainNavLinks: readonly NavLink[] = [
  { label: "Services", href: homeSectionHref("services") },
  { label: "Work", href: homeSectionHref("work") },
  { label: "AI assistants", href: homeSectionHref("ai") },
  { label: "Pricing", href: homeSectionHref("pricing") },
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
export type AppNavLink = NavLink & {
  icon: IconComponent;
  exact?: boolean;
};

export const portalNavLinks: readonly AppNavLink[] = [
  { label: "Overview", href: routes.portal, icon: Squares2X2Icon, exact: true },
  { label: "Requests", href: routes.portalRequests, icon: InboxStackIcon },
  { label: "Billing", href: routes.portalBilling, icon: CreditCardIcon },
];

export const adminNavLinks: readonly AppNavLink[] = [
  { label: "Requests", href: routes.admin, icon: InboxStackIcon },
  {
    label: "Client portal",
    href: routes.portal,
    icon: ArrowTopRightOnSquareIcon,
  },
];
