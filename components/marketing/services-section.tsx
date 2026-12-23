import { ClientSiteExample } from "@/components/marketing/client-site-example";
import { GoogleProfileExample } from "@/components/marketing/examples/google-profile-example";
import { LeadsExample } from "@/components/marketing/examples/leads-example";
import { MonthlyReportExample } from "@/components/marketing/examples/monthly-report-example";
import { SearchAdExample } from "@/components/marketing/examples/search-ad-example";
import { Section, SectionHeading } from "@/components/marketing/section";
import { ServiceCard } from "@/components/marketing/service-card";
import { TextLink } from "@/components/marketing/text-link";
import { servicesById } from "@/lib/content/services";
import { originSupplyPartners } from "@/lib/content/work";
import { startProjectHref } from "@/lib/routes";

/** Five of the six services; the AI receptionist has its own section. */
export const ServicesSection = () => (
  <Section id="services" containerClassName="flex flex-col gap-8 lg:gap-10">
    <div className="flex flex-col gap-4">
      <SectionHeading sectionId="services">
        What we set up for you
      </SectionHeading>
      <p className="max-w-[760px] text-lg text-muted-foreground sm:text-[19px]">
        Take the whole package or only the parts you are missing. Every account
        is created in your name, so it belongs to you.
      </p>
    </div>
    <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
      <ServiceCard
        service={servicesById.website}
        layout="wide"
        example={
          <ClientSiteExample
            screenshot={originSupplyPartners.screenshot}
            caption={
              <>
                <TextLink
                  href={originSupplyPartners.siteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {originSupplyPartners.title}
                  <span className="sr-only"> (opens in a new tab)</span>
                </TextLink>
                , a real client site
              </>
            }
          />
        }
      />
      <ServiceCard
        service={servicesById["google-business"]}
        layout="wide"
        exampleFirst
        example={<GoogleProfileExample />}
      />
      <ServiceCard
        service={servicesById["google-ads"]}
        layout="stacked"
        example={<SearchAdExample />}
      />
      <ServiceCard
        service={servicesById.analytics}
        layout="stacked"
        example={<MonthlyReportExample />}
      />
      <ServiceCard
        service={servicesById["admin-dashboard"]}
        layout="wide"
        example={<LeadsExample />}
      />
    </div>
    <p className="text-muted-foreground">
      Need a logo? We design those too. For something bigger, we build custom
      software and mobile apps.{" "}
      <TextLink href={startProjectHref([])}>
        Tell us what you have in mind.
      </TextLink>
    </p>
  </Section>
);
