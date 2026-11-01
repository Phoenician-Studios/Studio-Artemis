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
  location: "Jacksonville, Alabama",
  registration:
    "Studio Artemis LLC is a limited liability company registered in the State of Alabama.",
} as const;

export const mainNavLinks: readonly NavLink[] = [
  { label: "Services", href: homeSectionHref("services") },
  { label: "Work", href: homeSectionHref("work") },
  { label: "AI assistants", href: homeSectionHref("ai") },
  { label: "Pricing", href: homeSectionHref("pricing") },
];

export const startProjectLink: NavLink = {
  label: "Start a project",
  href: routes.startProject,
};

export const legalNavLinks: readonly NavLink[] = [
  { label: "Privacy Policy", href: routes.privacy },
  { label: "Terms of Service", href: routes.terms },
];

export const portalNavLinks: readonly NavLink[] = [
  { label: "Overview", href: routes.portal },
  { label: "Requests", href: routes.portalRequests },
  { label: "Billing", href: routes.portalBilling },
];
