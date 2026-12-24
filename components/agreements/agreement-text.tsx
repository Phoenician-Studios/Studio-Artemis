import { ProseBlocks } from "@/components/content/prose-blocks";
import type { AgreementDocument } from "@/lib/types/models";

type AgreementTextProps = { document: AgreementDocument };

/** The agreement's full wording, in a box that scrolls. */
export const AgreementText = ({ document }: AgreementTextProps) => (
  <div
    role="region"
    aria-label={document.title}
    // Focusable, so it scrolls from the keyboard.
    tabIndex={0}
    className="max-h-[28rem] overflow-y-auto rounded-xl border border-border bg-background p-5 text-[15px] leading-relaxed text-prose-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
  >
    {document.sections.map(({ heading, blocks }) => (
      <section key={heading} className="not-first:mt-6">
        <h3 className="font-heading text-lg font-bold text-foreground">
          {heading}
        </h3>
        <ProseBlocks blocks={blocks} />
      </section>
    ))}
  </div>
);
