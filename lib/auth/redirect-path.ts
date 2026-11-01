import { routes } from "@/lib/routes";

// A placeholder origin: only used to see where the browser would resolve a
// path, never shown or navigated to.
const internalOrigin = "https://internal.invalid";

// `//host` and `/\host` are protocol-relative URLs to browsers.
const protocolRelativePattern = /^\/[/\\]/;

const staysInternal = (path: string): boolean =>
  path.startsWith("/") &&
  !protocolRelativePattern.test(path) &&
  new URL(path, internalOrigin).origin === internalOrigin;

const normalize = (path: string): string => {
  const { pathname, search, hash } = new URL(path, internalOrigin);
  return `${pathname}${search}${hash}`;
};

// Normalizing can itself create a protocol-relative path (control characters
// are stripped, `/a/..//host` collapses to `//host`), so the value is checked
// both as given and as it will be navigated to.
export const resolveRedirectPath = (
  next: string | null | undefined,
): string => {
  if (!next || !staysInternal(next)) {
    return routes.portal;
  }

  const destination = normalize(next);
  return staysInternal(destination) ? destination : routes.portal;
};
