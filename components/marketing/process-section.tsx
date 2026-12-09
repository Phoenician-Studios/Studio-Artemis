import { ArrowLongDownIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { processScenes } from "@/components/marketing/process-scenes";
import { ProcessStory } from "@/components/marketing/process-story";
import { headingIdFor, SectionHeading } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import {
  type ProcessStep,
  processIntro,
  processSteps,
} from "@/lib/content/process";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

// Classes that only apply while the story is playing (ProcessStory sets
// data-story="playing" on its root). Without it, the steps are a plain list.
// The stage is full width because GSAP pins it with a fixed position, which
// would drop the content's centring margins.
const playing = {
  stage:
    "group-data-[story=playing]/process:h-[calc(100svh-var(--site-header-height))]",
  content:
    "group-data-[story=playing]/process:h-full group-data-[story=playing]/process:gap-6 group-data-[story=playing]/process:py-6",
  body: "group-data-[story=playing]/process:grid group-data-[story=playing]/process:min-h-0 group-data-[story=playing]/process:flex-1 group-data-[story=playing]/process:grid-cols-[150px_minmax(0,1fr)] group-data-[story=playing]/process:gap-10",
  rail: "hidden group-data-[story=playing]/process:block",
  steps: "group-data-[story=playing]/process:relative",
  step: "group-data-[story=playing]/process:absolute group-data-[story=playing]/process:inset-0",
};

export const ProcessSection = () => (
  <section
    id="process"
    aria-labelledby={headingIdFor("process")}
    // Scenes fly in from beside the column; clip so phones don't scroll sideways.
    className="overflow-x-clip border-t border-border"
  >
    <ProcessStory>
      <div data-process-stage="" className={playing.stage}>
        <Container
          className={cn(
            "flex flex-col gap-10 py-14 sm:py-16 lg:py-24",
            playing.content,
          )}
        >
          <div className="flex flex-col gap-3">
            <Eyebrow>{processIntro.eyebrow}</Eyebrow>
            <SectionHeading sectionId="process">
              {processIntro.heading}
            </SectionHeading>
          </div>
          <div className={playing.body}>
            <StepRail />
            <ol
              aria-label="How a project goes"
              className={cn("flex flex-col gap-16", playing.steps)}
            >
              {processSteps.map((step) => (
                <ProcessStepItem key={step.id} step={step} />
              ))}
            </ol>
          </div>
        </Container>
      </div>
    </ProcessStory>
  </section>
);

type ProcessStepItemProps = {
  step: ProcessStep;
};

const ProcessStepItem = ({ step }: ProcessStepItemProps) => {
  const Scene = processScenes[step.id];

  return (
    <li
      data-process-step={step.id}
      className={cn(
        "grid items-center gap-8 md:grid-cols-2 md:gap-12",
        playing.step,
      )}
    >
      <div className="flex flex-col gap-4">
        <Eyebrow>{step.eyebrow}</Eyebrow>
        <h3 className="font-heading text-[30px] leading-[1.1] font-bold sm:text-[40px]">
          {step.title}
        </h3>
        <p className="max-w-[460px] text-lg text-muted-foreground">
          {step.body}
        </p>
        {step.id === "mark" && (
          <div data-story-cta="" className="mt-2">
            <Button asChild size="lg">
              <Link href={routes.startProject}>Book a free discovery call</Link>
            </Button>
          </div>
        )}
      </div>
      <div data-process-scene="">
        <Scene />
      </div>
    </li>
  );
};

// The arrow's path through the story. Decorative: the steps list carries the
// same order for assistive tech.
const StepRail = () => (
  <div aria-hidden="true" className={cn("relative", playing.rail)}>
    <span className="absolute top-0 bottom-0 left-[7px] w-0.5 bg-input" />
    <span
      data-story-rail-arrow=""
      className="absolute top-0 -left-[3px] flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-background text-primary"
    >
      <ArrowLongDownIcon className="size-5 stroke-2" />
    </span>
    <ol className="flex h-full flex-col justify-around">
      {processSteps.map((step) => (
        <li
          key={step.id}
          data-story-rail-label=""
          className="pl-8 text-sm font-semibold tracking-[0.08em] story-rail-label uppercase"
        >
          {step.label}
        </li>
      ))}
    </ol>
  </div>
);
