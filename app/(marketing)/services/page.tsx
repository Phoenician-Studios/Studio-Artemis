import { AlsoAvailableSection } from "@/components/marketing/also-available-section";
import { ClientSiteExample } from "@/components/marketing/client-site-example";
import { CarLotExample } from "@/components/marketing/examples/car-lot-example";
import { GoogleProfileExample } from "@/components/marketing/examples/google-profile-example";
import { MonthlyReportExample } from "@/components/marketing/examples/monthly-report-example";
import { ReceptionistCallExample } from "@/components/marketing/examples/receptionist-call-example";
import { SearchAdExample } from "@/components/marketing/examples/search-ad-example";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { ServiceDetailSection } from "@/components/marketing/service-detail-section";
import { ServicesIntro } from "@/components/marketing/services-intro";
import { TextLink } from "@/components/marketing/text-link";
import { TryReceptionistButton } from "@/components/marketing/try-receptionist-button";
import { servicesPage } from "@/lib/content/marketing-pages";
import { servicesById } from "@/lib/content/services";
import { balmaMotors } from "@/lib/content/work";
import { publicPageMetadata } from "@/lib/seo/page-metadata";
import { websiteDesignLink } from "@/lib/site-config";

export const metadata = publicPageMetadata(servicesPage);

const ServicesPage = () => (
  <>
    <ServicesIntro />
    <ServiceDetailSection
      service={servicesById.website}
      tone="card"
      example={
        <ClientSiteExample
          screenshot={balmaMotors.screenshot}
          caption="Balma Motors, a real client. Shoppers filter cars by budget and book a test drive."
        />
      }
    >
      <TextLink href={websiteDesignLink.href}>
        {websiteDesignLink.label}
      </TextLink>
    </ServiceDetailSection>
    <ServiceDetailSection
      service={servicesById["google-business"]}
      tone="paper"
      example={<GoogleProfileExample isDetailed className="bg-card" />}
      exampleFirst
    />
    <ServiceDetailSection
      service={servicesById["google-ads"]}
      tone="card"
      example={<SearchAdExample />}
    />
    <ServiceDetailSection
      service={servicesById.analytics}
      tone="paper"
      example={<MonthlyReportExample isDetailed className="bg-card" />}
      exampleFirst
    />
    <ServiceDetailSection
      service={servicesById["admin-dashboard"]}
      tone="card"
      example={<CarLotExample />}
    >
      <div className="flex flex-col gap-2">
        <h4 className="font-heading text-[22px] leading-tight font-bold">
          When it earns its keep
        </h4>
        <p className="text-muted-foreground">
          Think of a car lot. Shoppers on the Balma Motors website browse the
          cars, filter by budget and book a test drive. A dashboard is the
          private side of a site like that, where the owner adds a car, changes
          a price or marks one sold.
        </p>
      </div>
    </ServiceDetailSection>
    <ServiceDetailSection
      service={servicesById["ai-assistant"]}
      tone="night"
      example={<ReceptionistCallExample className="bg-card" />}
      exampleFirst
    >
      <TryReceptionistButton />
      <p className="text-base text-muted-foreground">
        The demo answers for Studio Artemis. Ask it anything a customer would.
      </p>
    </ServiceDetailSection>
    <AlsoAvailableSection />
    <FinalCtaSection
      heading="Not sure which parts you need?"
      description="Tell us what you do and what you already have online. We will tell you which of the six would help, and which you can skip."
    />
  </>
);

export default ServicesPage;
