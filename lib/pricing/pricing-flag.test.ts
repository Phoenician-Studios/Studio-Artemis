import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The flag is read once, when the modules load.
const loadWithPricing = async (isShown: boolean) => {
  vi.stubEnv("NEXT_PUBLIC_SHOW_PRICING", String(isShown));
  const { mainNavLinks } = await import("@/lib/site-config");
  const { default: sitemap } = await import("@/app/sitemap");
  return {
    navLabels: mainNavLinks.map(({ label }) => label),
    paths: sitemap().map(({ url }) => new URL(url).pathname),
  };
};

describe("the pricing flag", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllEnvs());

  it("keeps the page out of the menu and sitemap while off", async () => {
    const { navLabels, paths } = await loadWithPricing(false);

    expect(navLabels).not.toContain("Pricing");
    expect(paths).not.toContain("/pricing");
  });

  it("adds the page to the menu, after Projects, and the sitemap when on", async () => {
    const { navLabels, paths } = await loadWithPricing(true);

    expect(navLabels.slice(0, 3)).toEqual(["Services", "Projects", "Pricing"]);
    expect(paths).toContain("/pricing");
  });
});
