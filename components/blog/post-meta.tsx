import type { BlogPost } from "@/lib/content/blog/types";
import { formatDate } from "@/lib/format/date";
import { cn } from "@/lib/utils";

type PostMetaProps = {
  post: Pick<BlogPost, "publishedOn" | "readingMinutes">;
  className?: string;
};

export const PostMeta = ({
  post: { publishedOn, readingMinutes },
  className,
}: PostMetaProps) => (
  <p className={cn("text-sm text-subtle-foreground", className)}>
    <time dateTime={publishedOn}>{formatDate(new Date(publishedOn))}</time> ·{" "}
    {readingMinutes} min read
  </p>
);
