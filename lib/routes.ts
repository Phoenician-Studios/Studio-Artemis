// Single source of truth for internal paths, so links never drift from routes.
export const routes = {
  home: "/",
  startProject: "/start-project",
  privacy: "/privacy",
  terms: "/terms",
} as const;

export const homeSectionIds = ["services", "work", "ai", "pricing"] as const;

export type HomeSectionId = (typeof homeSectionIds)[number];

export const homeSectionHref = (sectionId: HomeSectionId) =>
  `${routes.home}#${sectionId}`;
