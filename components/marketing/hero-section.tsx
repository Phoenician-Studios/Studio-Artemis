import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { headingIdFor } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { heroContent } from "@/lib/content/hero";
import { homeSectionHref, routes } from "@/lib/routes";

export const HeroSection = () => (
  <section id="top" aria-labelledby={headingIdFor("top")}>
    <Container className="flex flex-col gap-6 pt-10 pb-12 sm:gap-7 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-28">
      <Eyebrow>{heroContent.eyebrow}</Eyebrow>
      <h1
        id={headingIdFor("top")}
        className="max-w-[960px] font-heading text-[clamp(44px,7vw,88px)] leading-[1.02] font-bold tracking-[-0.02em]"
      >
        {heroContent.headline}
      </h1>
      <p className="max-w-[640px] text-xl text-muted-foreground">
        Studio Artemis designs and develops custom websites, web apps and mobile
        platforms, then connects them to AI phone and chat assistants that
        answer your customers around the clock.
      </p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-4">
        <Button asChild size="lg">
          <Link href={routes.startProject}>Book a free discovery call</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="font-medium">
          <Link href={homeSectionHref("work")}>See our work</Link>
        </Button>
      </div>
    </Container>
  </section>
);
