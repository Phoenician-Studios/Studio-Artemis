import Link from "next/link";
import { PostMeta } from "@/components/blog/post-meta";
import { Card } from "@/components/ui/card";
import type { BlogPost } from "@/lib/content/blog/types";
import { blogPostHref } from "@/lib/routes";

type BlogPostCardProps = {
  post: BlogPost;
};

export const BlogPostCard = ({ post }: BlogPostCardProps) => (
  <Card className="relative w-full gap-3 rounded-lg p-6 transition-colors hover:border-primary sm:p-8">
    <PostMeta post={post} />
    <h2 className="font-heading text-[22px] leading-tight font-bold">
      {/* The stretched link makes the whole card clickable. */}
      <Link
        href={blogPostHref(post.slug)}
        className="after:absolute after:inset-0 after:rounded-lg"
      >
        {post.title}
      </Link>
    </h2>
    <p className="text-muted-foreground">{post.description}</p>
  </Card>
);
