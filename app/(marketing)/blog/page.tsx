import { BlogPostCard } from "@/components/blog/blog-post-card";
import { Container } from "@/components/layout/container";
import { PageIntro } from "@/components/marketing/page-intro";
import { blogPosts } from "@/lib/content/blog/posts";
import { isUnpairedLastItem } from "@/lib/layout/two-column-grid";
import { routes } from "@/lib/routes";
import { publicPageMetadata } from "@/lib/seo/page-metadata";
import { cn } from "@/lib/utils";

export const metadata = publicPageMetadata({
  title: "Blog",
  description:
    "Plain-English guides for small business owners: what kind of website you need, what it costs, getting found on Google and AI receptionists.",
  path: routes.blog,
});

const BlogPage = () => (
  <Container className="flex flex-col gap-10 pt-6 pb-16 sm:pt-12 sm:pb-24">
    <PageIntro
      eyebrow="Blog"
      heading="Answers for small business owners"
      description="Not sure what your business needs online? Start here. Short, honest guides with no jargon and no hard sell."
    />
    <ul className="grid gap-6 md:grid-cols-2">
      {blogPosts.map((post, index) => {
        const isWide = isUnpairedLastItem(index, blogPosts.length);
        return (
          <li
            key={post.slug}
            data-layout={isWide ? "wide" : "default"}
            className={cn("flex", isWide && "md:col-span-2")}
          >
            <BlogPostCard post={post} />
          </li>
        );
      })}
    </ul>
  </Container>
);

export default BlogPage;
