import { CheckList } from "@/components/marketing/check-list";
import { QuotePicker } from "@/components/marketing/quote-picker";
import { Section, SectionHeading } from "@/components/marketing/section";
import { quoteContents } from "@/lib/content/quote";

export const QuoteSection = () => (
  <Section
    id="quote"
    containerClassName="grid items-center gap-10 lg:grid-cols-2 lg:gap-18"
  >
    <div className="flex flex-col gap-6">
      <SectionHeading sectionId="quote">
        Pick what you need. Get one written price.
      </SectionHeading>
      <p className="text-lg text-muted-foreground sm:text-[19px]">
        Every business starts from a different place, so we price yours after a
        short look at what you already have. The quote is free and there is no
        obligation.
      </p>
      <h3 className="font-heading text-xl font-bold">Your quote spells out</h3>
      <CheckList
        items={quoteContents}
        className="leading-normal text-prose-foreground"
      />
    </div>
    <QuotePicker />
  </Section>
);
