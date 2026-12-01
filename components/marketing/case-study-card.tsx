import Image from "next/image";
import { useId } from "react";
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
  caseStudy: { title, category, summary, status, screenshot },
  layout = "stacked",
}: CaseStudyCardProps) => {
  const titleId = useId();
  const isWide = layout === "wide";

  return (
    <article
      aria-labelledby={titleId}
      data-layout={layout}
      className={cn(isWide && "md:col-span-2")}
    >
      <Card
        className={cn(
          "h-full gap-0 py-0",
          isWide && "md:grid md:grid-cols-2 md:items-center",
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
          <h3
            id={titleId}
            className="font-heading text-[22px] font-bold sm:text-[26px]"
          >
            {title}
          </h3>
          <p className="text-muted-foreground">{summary}</p>
        </div>
      </Card>
    </article>
  );
};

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
