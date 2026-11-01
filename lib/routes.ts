// Single source of truth for internal paths, so links never drift from routes.
export const routes = {
  home: "/",
  startProject: "/start-project",
  privacy: "/privacy",
  terms: "/terms",
  signIn: "/sign-in",
  signUp: "/sign-up",
  portal: "/portal",
  portalRequests: "/portal/requests",
  portalBilling: "/portal/billing",
  admin: "/admin",
} as const;

export const apiRoutes = {
  session: "/api/auth/session",
} as const;

export const homeSectionIds = ["services", "work", "ai", "pricing"] as const;

export type HomeSectionId = (typeof homeSectionIds)[number];

export const homeSectionHref = (sectionId: HomeSectionId) =>
  `${routes.home}#${sectionId}`;

export const signInHref = (returnTo?: string) =>
  returnTo
    ? `${routes.signIn}?${new URLSearchParams({ next: returnTo })}`
    : routes.signIn;
