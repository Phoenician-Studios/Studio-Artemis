import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import BlogPostPage, {
  generateMetadata,
  generateStaticParams,
} from "@/app/(marketing)/blog/[slug]/page";
import { blogPosts } from "@/lib/content/blog/posts";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const firstPost = () => {
  const [first] = blogPosts;
  if (!first) throw new Error("No blog posts");
  return first;
};

const post = firstPost();
const propsFor = (slug: string) => ({
  params: Promise.resolve({ slug }),
  searchParams: Promise.resolve({}),
});

describe("Blog post page", () => {
  it("prerenders every post", () => {
    expect(generateStaticParams()).toEqual(
      blogPosts.map(({ slug }) => ({ slug })),
    );
  });

  it("renders the post with its sections and a way to get in touch", async () => {
    render(await BlogPostPage(propsFor(post.slug)));

    expect(
      screen.getByRole("heading", { level: 1, name: post.title }),
    ).toBeInTheDocument();
    for (const section of post.sections) {
      expect(
        screen.getByRole("heading", { level: 2, name: section.heading }),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "All posts" })).toHaveAttribute(
      "href",
      "/blog",
    );
    expect(
      screen.getByRole("link", { name: "(256) 581-1214" }),
    ).toHaveAttribute("href", "tel:+12565811214");
  });

  it("uses the post's title, description and URL for metadata", async () => {
    const metadata = await generateMetadata(propsFor(post.slug));

    expect(metadata.title).toBe(post.title);
    expect(metadata.description).toBe(post.description);
    expect(metadata.alternates).toEqual({ canonical: `/blog/${post.slug}` });
  });

  it("is not found for an unknown slug", async () => {
    await expect(BlogPostPage(propsFor("no-such-post"))).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});
