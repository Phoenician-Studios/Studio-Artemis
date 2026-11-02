import { BlogCallout } from "@/components/blog/blog-callout";
import { PostMeta } from "@/components/blog/post-meta";
import { ProseBlocks } from "@/components/content/prose-blocks";
import { BackLink } from "@/components/layout/back-link";
import { Container } from "@/components/layout/container";
import type { BlogPost } from "@/lib/content/blog/types";
import { routes } from "@/lib/routes";

type BlogArticleProps = {
  post: BlogPost;
};

export const BlogArticle = ({ post }: BlogArticleProps) => (
  <Container className="max-w-[760px] pt-6 pb-16 sm:pt-12 sm:pb-24">
    <BackLink href={routes.blog} label="All posts" />
    <article className="mt-6 leading-[1.7] text-prose-foreground">
      <h1 className="mb-3 font-heading text-[clamp(36px,8vw,48px)] leading-[1.1] font-bold text-foreground">
        {post.title}
      </h1>
      <PostMeta post={post} className="mb-6" />
      <ProseBlocks blocks={post.intro} />
      {post.sections.map((section) => (
        <section key={section.heading}>
          <h2 className="mt-10 mb-3 font-heading text-[26px] font-bold text-foreground">
            {section.heading}
          </h2>
          <ProseBlocks blocks={section.blocks} />
        </section>
      ))}
    </article>
    <BlogCallout />
  </Container>
);
