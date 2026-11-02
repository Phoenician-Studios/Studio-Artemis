import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/blog-article";
import { blogPosts, findBlogPost } from "@/lib/content/blog/posts";
import { blogPostHref } from "@/lib/routes";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

// Every post is prerendered, so waiting on params costs nothing, and blocking
// keeps a real 404 status for unknown slugs instead of streaming one.
export const instant = false;

export const generateStaticParams = () =>
  blogPosts.map(({ slug }) => ({ slug }));

const requirePost = (slug: string) => {
  const post = findBlogPost(slug);
  if (!post) notFound();
  return post;
};

export const generateMetadata = async ({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> => {
  const { slug } = await params;
  const { title, description } = requirePost(slug);
  return publicPageMetadata({ title, description, path: blogPostHref(slug) });
};

const BlogPostPage = async ({ params }: PageProps<"/blog/[slug]">) => {
  const { slug } = await params;
  return <BlogArticle post={requirePost(slug)} />;
};

export default BlogPostPage;
