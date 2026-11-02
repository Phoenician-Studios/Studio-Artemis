import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import BlogPage, { metadata } from "@/app/(marketing)/blog/page";
import { blogPosts } from "@/lib/content/blog/posts";

describe("Blog page", () => {
  it("links to every post with its description", () => {
    render(<BlogPage />);
    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(blogPosts.length);
    blogPosts.forEach((post, index) => {
      const item = within(items[index]!);
      expect(item.getByRole("link", { name: post.title })).toHaveAttribute(
        "href",
        `/blog/${post.slug}`,
      );
      expect(item.getByText(post.description)).toBeInTheDocument();
    });
  });

  it("is a public, canonical page", () => {
    expect(metadata.title).toBe("Blog");
    expect(metadata.alternates).toEqual({ canonical: "/blog" });
  });
});
