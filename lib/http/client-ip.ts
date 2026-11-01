// Vercel overwrites x-forwarded-for with the real client address, so its
// first entry can be trusted there.
export const getClientIp = (headers: Headers): string => {
  const forwardedIp = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedIp || headers.get("x-real-ip")?.trim() || "unknown";
};
