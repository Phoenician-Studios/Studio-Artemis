import { ProseBlocks } from "@/components/content/prose-blocks";
import { Container } from "@/components/layout/container";
import { formatEffectiveDate } from "@/lib/content/legal/format-effective-date";
import type { LegalDocument } from "@/lib/content/legal/types";

type LegalPageProps = {
  content: LegalDocument;
};

export const LegalPage = ({ content }: LegalPageProps) => (
  <Container className="max-w-[760px] pt-6 pb-16 sm:pt-12 sm:pb-24">
    <article className="leading-[1.7] text-prose-foreground">
      <h1 className="mb-2 font-heading text-[clamp(40px,10vw,52px)] leading-[1.1] font-bold text-foreground">
        {content.title}
      </h1>
      <p className="mb-6 text-subtle-foreground">
        Effective date:{" "}
        <time dateTime={content.effectiveDate}>
          {formatEffectiveDate(content.effectiveDate)}
        </time>
      </p>
      <ProseBlocks blocks={content.intro} />
      {content.sections.map((section) => (
        <section key={section.heading}>
          <h2 className="mt-10 mb-3 font-heading text-[26px] font-bold text-foreground">
            {section.heading}
          </h2>
          <ProseBlocks blocks={section.blocks} />
        </section>
      ))}
    </article>
  </Container>
);
