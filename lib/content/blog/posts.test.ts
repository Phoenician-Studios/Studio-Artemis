import { describe, expect, it } from "vitest";
import { blogPosts, findBlogPost } from "@/lib/content/blog/posts";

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
