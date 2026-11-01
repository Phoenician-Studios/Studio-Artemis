// Browsers always send Origin on cross-site POST and DELETE requests, so a
// missing or foreign Origin means the request did not come from our pages.
export const isSameOriginRequest = (request: Request): boolean =>
  request.headers.get("origin") === new URL(request.url).origin;
