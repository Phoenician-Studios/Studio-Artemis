import { apiRoutes, routes } from "@/lib/routes";

// BotID attaches its proof only to requests listed here, and the server treats
// a request without one as a bot. A server action posts to the page it is used
// on, and every marketing page has the contact form, so each one is listed.
export const botProtectedRoutes = [
  routes.home,
  routes.services,
  routes.websiteDesign,
  routes.pricing,
  routes.work,
  routes.aiAssistants,
  routes.contact,
  routes.privacy,
  routes.terms,
  routes.blog,
  `${routes.blog}/*`,
  routes.signIn,
  routes.signUp,
  routes.resetPassword,
  routes.verifyEmail,
  `${routes.demo}/*`,
  apiRoutes.receptionistCalls,
].map((path) => ({ path, method: "POST" as const }));
