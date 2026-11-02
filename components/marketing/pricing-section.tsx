import { PricingAddOnCard } from "@/components/marketing/pricing-add-on-card";
import { PricingTierCard } from "@/components/marketing/pricing-tier-card";
import { Section, SectionHeading } from "@/components/marketing/section";
import { pricingAddOns, pricingTiers } from "@/lib/content/pricing";

export const PricingSection = () => (
  <Section id="pricing" containerClassName="flex flex-col gap-8 lg:gap-12">
    <div className="flex flex-col items-center gap-3 text-center">
      <SectionHeading sectionId="pricing">
        Friendly, upfront pricing
      </SectionHeading>
      <p className="max-w-[560px] text-muted-foreground">
        Start with a $250 landing page and grow from there. Fixed quotes, no
        hourly surprises.
      </p>
    </div>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-6">
      {pricingTiers.map((tier) => (
        <PricingTierCard key={tier.name} tier={tier} />
      ))}
    </div>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-6">
      {pricingAddOns.map((addOn) => (
        <PricingAddOnCard key={addOn.title} addOn={addOn} />
      ))}
    </div>
  </Section>
);
