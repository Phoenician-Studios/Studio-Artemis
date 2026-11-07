import { describe, expect, it } from "vitest";
import { blogPosts, findBlogPost } from "@/lib/content/blog/posts";
import { planOffers } from "@/lib/content/plan-offers";

const retiredTierPrices = ["$250", "$750", "$2,500", "$7,500"];

describe("blogPosts", () => {
  it("gives every post a unique, URL-safe slug", () => {
    const slugs = blogPosts.map(({ slug }) => slug);

    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("lists the newest posts first", () => {
    const dates = blogPosts.map(({ publishedOn }) => publishedOn);

    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("never quotes the studio's own prices", () => {
    const copy = JSON.stringify(blogPosts);

    for (const { price } of planOffers) expect(copy).not.toContain(price);
    for (const price of retiredTierPrices) expect(copy).not.toContain(price);
  });
});

describe("findBlogPost", () => {
  it("finds a post by its slug", () => {
    const [first] = blogPosts;
    if (!first) throw new Error("No blog posts");

    expect(findBlogPost(first.slug)).toBe(first);
  });

  it("finds nothing for an unknown slug", () => {
    expect(findBlogPost("no-such-post")).toBeUndefined();
  });
});
