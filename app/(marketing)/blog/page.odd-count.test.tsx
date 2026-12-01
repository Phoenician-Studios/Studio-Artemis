import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import BlogPage from "@/app/(marketing)/blog/page";

// The real list is even today, so an odd one is forced here to cover the
// post that would otherwise sit alone on the last row.
vi.mock("@/lib/content/blog/posts", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/content/blog/posts")>();
  return { ...actual, blogPosts: actual.blogPosts.slice(0, 3) };
});

describe("Blog page with an odd number of posts", () => {
  it("widens the last post to span both columns", () => {
    render(<BlogPage />);
    const items = screen.getAllByRole("listitem");

    expect(items.map((item) => item.dataset.layout)).toEqual([
      "default",
      "default",
      "wide",
    ]);
    expect(items.at(-1)).toHaveClass("md:col-span-2");
  });
});
