import { connection } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";
import { blogPosts } from "@/lib/content/blog/posts";

vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/lib/pricing/is-pricing-published", () => ({
  isPricingPublished: vi.fn(),
}));

describe("sitemap", () => {
  beforeEach(() => vi.mocked(isPricingPublished).mockResolvedValue(false));

  it("lists every public page as an absolute URL", async () => {
    expect((await sitemap()).map(({ url }) => url)).toEqual([
      "http://localhost:3000/",
      "http://localhost:3000/services",
      "http://localhost:3000/website-design",
      "http://localhost:3000/work",
      "http://localhost:3000/ai-assistants",
      "http://localhost:3000/contact",
      "http://localhost:3000/privacy",
      "http://localhost:3000/terms",
      "http://localhost:3000/blog",
      ...blogPosts.map(({ slug }) => `http://localhost:3000/blog/${slug}`),
    ]);
  });

  it("adds the pricing page once prices are public", async () => {
    vi.mocked(isPricingPublished).mockResolvedValue(true);

    expect((await sitemap()).map(({ url }) => url)).toContain(
      "http://localhost:3000/pricing",
    );
  });

  it("is built per request, so it follows the pricing flag", async () => {
    await sitemap();

    expect(connection).toHaveBeenCalled();
  });

  it("leaves out signed-in areas", async () => {
    const urls = (await sitemap()).map(({ url }) => url);

    expect(urls.some((url) => /\/(portal|admin|api)/.test(url))).toBe(false);
  });
});
