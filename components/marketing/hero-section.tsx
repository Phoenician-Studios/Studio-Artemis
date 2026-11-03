import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { HeroHeadline } from "@/components/marketing/hero-headline";
import { HeroOrbit } from "@/components/marketing/hero-orbit";
import {
  delayStyle,
  heroCopyDelay,
} from "@/components/marketing/hero-timeline";
import { headingIdFor } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { heroContent } from "@/lib/content/hero";
import { homeSectionHref, routes } from "@/lib/routes";

// The intro and the scroll story play with CSS alone, so the hero stays a
// server component and renders complete without JavaScript.
export const HeroSection = () => (
  <section
    id="top"
    aria-labelledby={headingIdFor("top")}
    className="relative overflow-clip"
  >
    <div data-hero-stage="" className="hero-stage">
      <HeroOrbit className="absolute hero-orbit-position hidden w-[620px] hero-scroll-orbit hero-orbit-fade opacity-70 lg:block" />
      <Container
        data-hero-content=""
        className="relative flex hero-scroll-content flex-col gap-6 pt-10 pb-12 sm:gap-7 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-28"
      >
        <Eyebrow
          style={delayStyle(heroCopyDelay.eyebrow)}
          className="motion-safe:animate-hero-fade-up"
        >
          {heroContent.eyebrow}
        </Eyebrow>
        <HeroHeadline
          id={headingIdFor("top")}
          lead={heroContent.headlineLead}
          accent={heroContent.headlineAccent}
        />
        <p
          style={delayStyle(heroCopyDelay.description)}
          className="max-w-[640px] text-xl text-muted-foreground motion-safe:animate-hero-fade-up"
        >
          Studio Artemis designs and develops custom websites, web apps and
          mobile platforms, then connects them to AI phone and chat assistants
          that answer your customers around the clock.
        </p>
        <div
          style={delayStyle(heroCopyDelay.actions)}
          className="mt-2 flex flex-col gap-3 motion-safe:animate-hero-fade-up sm:flex-row sm:flex-wrap sm:gap-4"
        >
          <Button asChild size="lg">
            <Link href={routes.startProject}>Book a free discovery call</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="font-medium">
            <Link href={homeSectionHref("work")}>See our work</Link>
          </Button>
        </div>
      </Container>
    </div>
    <div aria-hidden="true" className="hero-pin-spacer" />
  </section>
);
