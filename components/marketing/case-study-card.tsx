import { useId } from "react";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { CaseStudy } from "@/lib/content/work";

type CaseStudyCardProps = {
  caseStudy: CaseStudy;
};

export const CaseStudyCard = ({
  caseStudy: { title, category, summary, status },
}: CaseStudyCardProps) => {
  const titleId = useId();

  return (
    <article aria-labelledby={titleId}>
      <Card className="h-full gap-0 py-0">
        <ScreenshotPlaceholder title={title} />
        <div className="flex flex-col gap-2.5 p-7">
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
          <h3 id={titleId} className="font-heading text-[26px] font-bold">
            {title}
          </h3>
          <p className="text-muted-foreground">{summary}</p>
        </div>
      </Card>
    </article>
  );
};

// Real screenshots arrive with the case study assets; until then the design
// shows a labelled placeholder.
type ScreenshotPlaceholderProps = {
  title: string;
};

const ScreenshotPlaceholder = ({ title }: ScreenshotPlaceholderProps) => (
  <div
    role="img"
    aria-label={`${title} screenshot placeholder`}
    className="flex h-60 items-center justify-center bg-secondary px-6 text-center text-sm text-subtle-foreground"
  >
    [{title} screenshot]
  </div>
);
