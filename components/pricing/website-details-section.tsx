import { CheckList } from "@/components/marketing/check-list";
import { Section, SectionHeading } from "@/components/marketing/section";
import { BookingFormExample } from "@/components/pricing/booking-form-example";
import { WebsitePageExample } from "@/components/pricing/website-page-example";
import { InfoTooltip } from "@/components/shared/info-tooltip";
import {
  domainPriceDetails,
  websiteDetailsHeadings,
  websiteExtraCosts,
  websiteExtras,
  websitePages,
} from "@/lib/content/pricing";

const subheadingClassName = "font-heading text-[26px] leading-tight font-bold";
const costRowClassName =
  "flex min-h-12.5 items-center justify-between gap-4 border-t border-border leading-normal";

type WebsiteDetailsSectionProps = {
  /** Off while prices are hidden: the headings and costs leave them out. */
  showPrices?: boolean;
};

export const WebsiteDetailsSection = ({
  showPrices = true,
}: WebsiteDetailsSectionProps) => {
  const headings = websiteDetailsHeadings(showPrices);

  return (
    <Section
      id="website-details"
      containerClassName="flex flex-col gap-10 lg:gap-12"
    >
      <div className="flex max-w-[720px] flex-col gap-3">
        <SectionHeading sectionId="website-details">
          {headings.details}
        </SectionHeading>
        <p className="text-lg text-muted-foreground sm:text-[19px]">
          Three finished pages, written for you, with booking built in. It is
          ready for customers the day it goes live.
        </p>
      </div>
      <ol className="grid gap-9 md:grid-cols-3 md:gap-7">
        {websitePages.map(({ id, title, contents }, index) => (
          <li key={id} className="flex flex-col gap-4">
            <WebsitePageExample page={id} />
            <h3 className="font-heading text-[22px] leading-tight font-bold">
              {index + 1}. {title}
            </h3>
            <CheckList
              items={contents}
              className="text-base leading-normal text-prose-foreground"
            />
          </li>
        ))}
      </ol>
      <div
        data-theme="dark"
        className="grid items-center gap-8 rounded-lg border border-border bg-background p-6 text-foreground sm:p-11 lg:grid-cols-[1.35fr_1fr] lg:gap-15"
      >
        <div className="flex flex-col gap-3">
          <h3 className="font-heading text-[28px] leading-[1.15] font-bold text-balance sm:text-[34px]">
            Customers can book from any page
          </h3>
          <p className="text-lg text-muted-foreground">
            A Book now button follows them around the whole site. One tap opens
            the booking form on top of whatever they are reading, so nobody has
            to go looking for it.
          </p>
        </div>
        <BookingFormExample />
      </div>
      <div className="grid gap-10 md:grid-cols-2 md:gap-15">
        <div className="flex flex-col gap-4.5">
          <h3 className={subheadingClassName}>{headings.extras}</h3>
          <CheckList
            items={websiteExtras}
            className="text-base leading-normal text-prose-foreground"
          />
        </div>
        {showPrices && <ExtraCosts />}
      </div>
    </Section>
  );
};

const ExtraCosts = () => (
  <div className="flex flex-col gap-4.5">
    <h3 className={subheadingClassName}>What costs extra</h3>
    <ul>
      <li className={costRowClassName}>
        Your domain name
        <strong className="-mr-2.5 flex items-center text-right">
          Depends on the name
          <InfoTooltip label="What domain names usually cost">
            {domainPriceDetails}
          </InfoTooltip>
        </strong>
      </li>
      {websiteExtraCosts.map(({ name, price }) => (
        <li key={name} className={costRowClassName}>
          {name}
          <strong className="text-right whitespace-nowrap">{price}</strong>
        </li>
      ))}
    </ul>
  </div>
);
