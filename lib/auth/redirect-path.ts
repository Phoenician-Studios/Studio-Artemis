import { routes } from "@/lib/routes";

// `//host` and `/\host` are protocol-relative URLs to browsers, so only a
// single leading slash followed by a normal path character is trusted.
const internalPathPattern = /^\/(?![/\\])/;

export const resolveRedirectPath = (next: string | null | undefined): string =>
  next && internalPathPattern.test(next) ? next : routes.portal;
