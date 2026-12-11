import { ArrowUpRightIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import { type ReactNode, useId } from "react";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { CaseStudy, CaseStudyScreenshot } from "@/lib/content/work";
import { cn } from "@/lib/utils";

/**
 * `wide` spans both grid columns from md up, with the screenshot beside the
 * text, so an odd last card fills its row instead of sitting alone.
 */
export type CaseStudyCardLayout = "stacked" | "wide";

type CaseStudyCardProps = {
  caseStudy: CaseStudy;
  layout?: CaseStudyCardLayout;
};

export const CaseStudyCard = ({
  caseStudy: { title, category, summary, status, screenshot, siteUrl },
  layout = "stacked",
}: CaseStudyCardProps) => {
  const titleId = useId();
  const isWide = layout === "wide";
  // Labels the article with the title alone, not the link's new-tab hint.
  const titleLabel = <span id={titleId}>{title}</span>;

  return (
    <article
      aria-labelledby={titleId}
      data-layout={layout}
      className={cn(isWide && "md:col-span-2")}
    >
      <Card
        className={cn(
          "relative h-full gap-0 py-0",
          isWide && "md:grid md:grid-cols-2 md:items-center",
          siteUrl &&
            "transition-colors hover:border-primary has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring",
        )}
      >
        <Screenshot {...screenshot} isWide={isWide} />
        <div className="flex flex-col gap-2.5 p-6 sm:p-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <Eyebrow className="text-[13px] tracking-[0.12em]">
              {category}
            </Eyebrow>
            {status && (
              <Badge
                variant="outline"
                className="h-auto border-input px-2.5 text-muted-foreground"
              >
                {status}
              </Badge>
            )}
          </div>
          <h3 className="font-heading text-[22px] font-bold sm:text-[26px]">
            {siteUrl ? (
              <SiteLink href={siteUrl}>{titleLabel}</SiteLink>
            ) : (
              titleLabel
            )}
          </h3>
          <p className="text-muted-foreground">{summary}</p>
        </div>
      </Card>
    </article>
  );
};

type SiteLinkProps = {
  href: string;
  children: ReactNode;
};

// The link's ::after covers the whole card (the nearest positioned ancestor),
// so a click anywhere on the card opens the site while screen readers still
// hear one link named after the project.
const SiteLink = ({ href, children }: SiteLinkProps) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1.5 outline-none group-hover/card:text-primary after:absolute after:inset-0"
  >
    {/* An inline wrapper keeps the space before the hint, which the flex link would collapse. */}
    <span>
      {children} <span className="sr-only">(opens in a new tab)</span>
    </span>
    <ArrowUpRightIcon aria-hidden="true" className="size-5 shrink-0" />
  </a>
);

// The grid is two columns from md up, and a wide card gives its screenshot
// half its width, so a screenshot is at most half the 1200px content width.
const screenshotSizes =
  "(min-width: 1248px) 588px, (min-width: 768px) 50vw, 100vw";

type ScreenshotProps = CaseStudyScreenshot & { isWide: boolean };

const Screenshot = ({ src, alt, isWide }: ScreenshotProps) => (
  <div
    className={cn(
      "relative aspect-video overflow-hidden border-b border-border bg-secondary",
      isWide && "md:border-r md:border-b-0",
    )}
  >
    <Image
      src={src}
      alt={alt}
      fill
      sizes={screenshotSizes}
      className="object-cover object-top"
    />
  </div>
);
