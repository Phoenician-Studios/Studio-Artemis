import { routes } from "@/lib/routes";

// Only pages listed here are counted, so a new private page stays private
// until someone adds it. Sign-in and account pages are left out on purpose.
const measuredPages: readonly string[] = [
  routes.home,
  routes.services,
  routes.websiteDesign,
  routes.pricing,
  routes.work,
  routes.aiAssistants,
  routes.contact,
  routes.blog,
  routes.privacy,
  routes.terms,
];

/** Whether Google Analytics may know about a visit to this page. */
export const isMeasuredPath = (pathname: string) =>
  measuredPages.includes(pathname) || pathname.startsWith(`${routes.blog}/`);
