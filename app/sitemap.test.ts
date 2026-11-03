import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { blogPosts } from "@/lib/content/blog/posts";

describe("sitemap", () => {
  it("lists every public page as an absolute URL", () => {
    expect(sitemap().map(({ url }) => url)).toEqual([
      "http://localhost:3000/",
      "http://localhost:3000/services",
      "http://localhost:3000/work",
      "http://localhost:3000/ai-assistants",
      "http://localhost:3000/pricing",
      "http://localhost:3000/start-project",
      "http://localhost:3000/privacy",
      "http://localhost:3000/terms",
      "http://localhost:3000/blog",
      ...blogPosts.map(({ slug }) => `http://localhost:3000/blog/${slug}`),
    ]);
  });

  it("leaves out signed-in areas", () => {
    const urls = sitemap().map(({ url }) => url);

    expect(urls.some((url) => /\/(portal|admin|api)/.test(url))).toBe(false);
  });
});
