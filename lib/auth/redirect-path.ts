import { routes } from "@/lib/routes";

// A placeholder origin: only used to see where the browser would resolve
// `next`, never shown or navigated to.
const internalOrigin = "https://internal.invalid";

// Resolving the value the way the browser will catches every trick at once:
// `//host`, `/\host`, and control characters (`/\t/host`) that URL parsing
// strips before treating the result as protocol-relative.
export const resolveRedirectPath = (
  next: string | null | undefined,
): string => {
  if (!next?.startsWith("/")) {
    return routes.portal;
  }

  const destination = new URL(next, internalOrigin);
  if (destination.origin !== internalOrigin) {
    return routes.portal;
  }
  return `${destination.pathname}${destination.search}${destination.hash}`;
};
