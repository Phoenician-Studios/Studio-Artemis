// Single source of truth for internal paths, so links never drift from routes.
export const routes = {
  home: "/",
  startProject: "/start-project",
  privacy: "/privacy",
  terms: "/terms",
} as const;

export const homeSection = (sectionId: string) => `${routes.home}#${sectionId}`;
