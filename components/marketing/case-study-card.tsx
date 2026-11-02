import Image from "next/image";
import { useId } from "react";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { CaseStudy, CaseStudyScreenshot } from "@/lib/content/work";

type CaseStudyCardProps = {
  caseStudy: CaseStudy;
};

export const CaseStudyCard = ({
  caseStudy: { title, category, summary, status, screenshot },
}: CaseStudyCardProps) => {
  const titleId = useId();

  return (
    <article aria-labelledby={titleId}>
      <Card className="h-full gap-0 py-0">
        <Screenshot {...screenshot} />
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

// The grid is two columns from md up, so a card is at most half the
// 1200px content width.
const screenshotSizes =
  "(min-width: 1248px) 588px, (min-width: 768px) 50vw, 100vw";

const Screenshot = ({ src, alt }: CaseStudyScreenshot) => (
  <div className="relative aspect-video overflow-hidden border-b border-border bg-secondary">
    <Image
      src={src}
      alt={alt}
      fill
      sizes={screenshotSizes}
      className="object-cover object-top"
    />
  </div>
);
