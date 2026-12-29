// @vitest-environment node
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { botProtectedRoutes } from "@/lib/security/bot-protected-routes";

const marketingDir = path.join(process.cwd(), "app", "(marketing)");

// "blog/[slug]/page.tsx" is served at "/blog/x".
const marketingPaths = readdirSync(marketingDir, { recursive: true })
  .map(String)
  .filter((file) => path.basename(file) === "page.tsx")
  .map((file) =>
    path.posix.join("/", path.dirname(file).replace(/\[[^\]]+\]/g, "x")),
  );

const isProtected = (pathname: string) =>
  botProtectedRoutes.some(({ path: pattern }) =>
    pattern.endsWith("/*")
      ? pathname.startsWith(pattern.slice(0, -1))
      : pathname === pattern,
  );

describe("botProtectedRoutes", () => {
  // The contact form is on all of them, and an unlisted page would have every
  // message sent from it refused as a bot's.
  it("covers every marketing page", () => {
    expect(marketingPaths).toContain("/");
    expect(marketingPaths.filter((page) => !isProtected(page))).toEqual([]);
  });

  it("leaves webhooks and sign-in sessions alone", () => {
    expect(isProtected("/api/stripe/webhook")).toBe(false);
    expect(isProtected("/api/receptionist/twilio/voice")).toBe(false);
    expect(isProtected("/api/auth/session")).toBe(false);
  });
});
