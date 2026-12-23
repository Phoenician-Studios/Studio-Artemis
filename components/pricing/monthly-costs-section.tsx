import { Section, SectionHeading } from "@/components/marketing/section";
import { monthlyCosts } from "@/lib/content/pricing";

export const MonthlyCostsSection = () => (
  <Section
    id="monthly-costs"
    tone="card"
    containerClassName="flex flex-col gap-9 lg:gap-11"
  >
    <div className="flex flex-col gap-3">
      <SectionHeading sectionId="monthly-costs">
        What costs monthly
      </SectionHeading>
      <p className="text-lg text-muted-foreground sm:text-[19px]">
        Hosting comes with every website. The rest is up to you.
      </p>
    </div>
    <ul>
      {monthlyCosts.map(({ title, description, price, terms }) => (
        <li
          key={title}
          className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 border-t border-border py-5.5 md:grid-cols-[1fr_1.7fr_0.6fr] md:gap-x-10"
        >
          <h3 className="font-heading text-xl leading-snug font-bold sm:text-[22px]">
            {title}
          </h3>
          <p className="order-3 col-span-full text-muted-foreground md:order-none md:col-span-1">
            {description}
          </p>
          <p className="flex flex-col text-right leading-tight">
            <strong className="font-heading text-2xl">{price}</strong>
            <span className="text-sm text-muted-foreground">{terms}</span>
          </p>
        </li>
      ))}
    </ul>
  </Section>
);
