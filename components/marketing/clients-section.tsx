import { ArrowUpRightIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import { Section, SectionHeading } from "@/components/marketing/section";
import { TextLink } from "@/components/marketing/text-link";
import { type FeaturedClient, featuredClients } from "@/lib/content/work";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const [leadClient, ...otherClients] = featuredClients;

export const ClientsSection = () => (
  <Section id="work" containerClassName="flex flex-col gap-8 lg:gap-10">
    <div className="flex flex-col gap-4">
      <SectionHeading sectionId="work">
        Businesses we have built for
      </SectionHeading>
      <p className="text-lg text-muted-foreground sm:text-[19px]">
        Real clients with live websites. Tap any of them to visit, or{" "}
        <TextLink href={routes.work}>see all our projects</TextLink>.
      </p>
    </div>
    <div className="grid gap-10 lg:grid-cols-[1.92fr_1fr]">
      <ClientCard client={leadClient} isLead />
      <div className="grid gap-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-1 lg:gap-8">
        {otherClients.map((client) => (
          <ClientCard key={client.caseStudy.title} client={client} />
        ))}
      </div>
    </div>
  </Section>
);

type ClientCardProps = {
  client: FeaturedClient;
  isLead?: boolean;
};

const ClientCard = ({
  client: {
    caseStudy: { title, siteUrl, screenshot },
    summary,
  },
  isLead = false,
}: ClientCardProps) => (
  <article className="group relative flex flex-col gap-4 rounded-lg has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring">
    <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-secondary">
      <Image
        src={screenshot.src}
        alt={screenshot.alt}
        fill
        sizes={
          isLead
            ? "(min-width: 1248px) 765px, (min-width: 1024px) 65vw, 100vw"
            : "(min-width: 1248px) 398px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        }
        className="object-cover object-top"
      />
    </div>
    <div className="flex flex-col gap-2">
      <h3
        className={cn(
          "font-heading leading-tight font-bold",
          isLead ? "text-[26px]" : "text-xl",
        )}
      >
        {/* Covers the card, so a tap anywhere on it opens the site. */}
        <a
          href={siteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 outline-none group-hover:text-primary after:absolute after:inset-0"
        >
          <span>
            {title} <span className="sr-only">(opens in a new tab)</span>
          </span>
          <ArrowUpRightIcon
            aria-hidden="true"
            className="size-5 shrink-0 text-primary"
          />
        </a>
      </h3>
      <p className="text-base text-muted-foreground">{summary}</p>
    </div>
  </article>
);
