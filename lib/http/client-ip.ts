// Cloudflare sets cf-connecting-ip to the address it accepted the connection
// from and strips any copy the visitor sent. x-forwarded-for is not used: on
// Cloudflare its first entry is whatever the visitor put there.
export const getClientIp = (headers: Headers): string =>
  headers.get("cf-connecting-ip")?.trim() || "unknown";
