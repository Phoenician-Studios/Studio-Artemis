import { BlogPostCard } from "@/components/blog/blog-post-card";
import { Container } from "@/components/layout/container";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { blogPosts } from "@/lib/content/blog/posts";
import { routes } from "@/lib/routes";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata({
  title: "Blog",
  description:
    "Plain-English guides for small business owners: what kind of website you need, what it costs, getting found on Google and AI receptionists.",
  path: routes.blog,
});

const BlogPage = () => (
  <Container className="flex flex-col gap-10 pt-6 pb-16 sm:pt-12 sm:pb-24">
    <header className="flex max-w-[720px] flex-col gap-4">
      <Eyebrow>Blog</Eyebrow>
      <h1 className="font-heading text-[clamp(40px,8vw,60px)] leading-[1.05] font-bold">
        Answers for small business owners
      </h1>
      <p className="text-lg text-muted-foreground">
        Not sure what your business needs online? Start here. Short, honest
        guides with no jargon and no hard sell.
      </p>
    </header>
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-6">
      {blogPosts.map((post) => (
        <li key={post.slug} className="flex">
          <BlogPostCard post={post} />
        </li>
      ))}
    </ul>
  </Container>
);

export default BlogPage;
