import {
  ArrowLongRightIcon,
  CheckCircleIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import Image from "next/image";
import type { ComponentType, ReactNode } from "react";
import { ChatPreview } from "@/components/marketing/chat-preview";
import { Card } from "@/components/ui/card";
import { aiAssistant } from "@/lib/content/ai-assistant";
import { type ProcessStepId, processScreenshot } from "@/lib/content/process";
import { cn } from "@/lib/utils";

// The visual beside each step of the process story. Every scene renders in its
// finished state; the scroll story animates into it on large screens. The
// data-story-* hooks are what process-story-timeline.ts animates.

type BrowserFrameProps = {
  children: ReactNode;
  className?: string;
};

const BrowserFrame = ({ children, className }: BrowserFrameProps) => (
  <div
    className={cn(
      "w-full overflow-hidden rounded-2xl border border-input bg-card",
      className,
    )}
  >
    <div className="flex h-8 items-center gap-1.5 border-b border-border px-3.5">
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="size-2.5 rounded-full bg-input" />
      ))}
    </div>
    <div className="relative aspect-[16/10]">{children}</div>
  </div>
);

// A low-fidelity sketch of a site page, drawn with bars and pills in the
// brand's tokens. Each part is a [data-story-block] the story staggers in.
const Wireframe = () => (
  <div
    aria-hidden="true"
    className="flex h-full flex-col gap-[6%] p-[4%] sm:gap-[7%] sm:p-[5%]"
  >
    <WireframeHeader />
    <WireframeHero />
    <WireframeCards />
  </div>
);

const navLinkWidths = ["w-5", "w-4", "w-6"];

const WireframeHeader = () => (
  <div data-story-block="header" className="flex items-center gap-2">
    <span className="size-2.5 rounded-full border-[1.5px] border-primary" />
    <SketchLine className="w-[14%] bg-foreground/50" />
    <span className="ml-auto flex items-center gap-2">
      {navLinkWidths.map((width) => (
        <SketchLine key={width} className={cn("hidden sm:block", width)} />
      ))}
      <span className="h-3 w-10 rounded-full bg-primary/80" />
    </span>
  </div>
);

const WireframeHero = () => (
  <div data-story-block="hero" className="grid grid-cols-[3fr_2fr] gap-[5%]">
    <div className="flex flex-col justify-center gap-1.5 sm:gap-2">
      <SketchLine className="w-[30%] bg-primary/70" />
      <span className="h-2.5 w-[95%] rounded-full bg-foreground/70 sm:h-3.5" />
      <span className="h-2.5 w-[70%] rounded-full bg-primary/70 sm:h-3.5" />
      <SketchLine className="mt-1 w-[85%]" />
      <SketchLine className="w-[60%]" />
      <span className="mt-1 flex gap-1.5">
        <span className="h-3.5 w-[34%] rounded-full bg-primary sm:h-4" />
        <span className="h-3.5 w-[26%] rounded-full border border-input sm:h-4" />
      </span>
    </div>
    <div className="flex aspect-square items-center justify-center self-center rounded-full border border-input">
      <span className="size-[62%] rounded-full border-[1.5px] border-dashed border-subtle-foreground/60" />
    </div>
  </div>
);

const sketchedCardKeys = ["websites", "apps", "assistants"];

const WireframeCards = () => (
  <div data-story-block="cards" className="mt-auto grid grid-cols-3 gap-2">
    {sketchedCardKeys.map((card) => (
      <span
        key={card}
        className="flex flex-col gap-1.5 rounded-md border border-border bg-secondary p-2"
      >
        <span className="size-2.5 rounded-sm border-[1.5px] border-primary/80" />
        <SketchLine className="w-[70%] bg-foreground/50" />
        <SketchLine className="hidden w-full sm:block" />
      </span>
    ))}
  </div>
);

type SketchLineProps = {
  className?: string;
};

/** A line of text in the sketch. */
const SketchLine = ({ className }: SketchLineProps) => (
  <span className={cn("block h-1.5 rounded-full bg-input", className)} />
);

type SiteScreenshotProps = {
  className?: string;
};

const SiteScreenshot = ({ className }: SiteScreenshotProps) => (
  <Image
    src={processScreenshot.src}
    alt={processScreenshot.alt}
    fill
    sizes="(min-width: 1024px) 560px, 100vw"
    className={cn("object-cover object-top", className)}
  />
);

const CallScene = () => (
  <Card className="mx-auto w-full max-w-sm items-center gap-5 p-8 text-center">
    <span className="relative flex size-20 items-center justify-center rounded-full bg-primary text-primary-foreground">
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full border-2 border-primary motion-safe:animate-ping"
      />
      <PhoneIcon aria-hidden="true" className="size-9" />
    </span>
    <span className="flex flex-col gap-1">
      <span className="font-heading text-xl font-bold">
        Free discovery call
      </span>
      <span className="text-muted-foreground">
        Studio Artemis · calling you
      </span>
    </span>
  </Card>
);

const DesignScene = () => (
  <BrowserFrame>
    <Wireframe />
  </BrowserFrame>
);

const BuildScene = () => (
  <BrowserFrame>
    <Wireframe />
    <div data-story-reveal="" className="absolute inset-0">
      <SiteScreenshot />
    </div>
  </BrowserFrame>
);

const LaunchScene = () => (
  <div className="relative flex items-end gap-6">
    <BrowserFrame className="flex-1">
      <SiteScreenshot />
    </BrowserFrame>
    <div
      data-story-phone=""
      className="relative aspect-[9/19] w-[30%] shrink-0 overflow-hidden rounded-[28px] border-[6px] border-input bg-card"
    >
      <Image
        src={processScreenshot.src}
        alt=""
        fill
        sizes="180px"
        className="object-cover object-[12%_top]"
      />
      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
        Live
      </span>
    </div>
  </div>
);

// The booking card overlaps the chat's bottom edge, like a notification
// arriving, so the scene fits the pinned stage on 720px-tall screens.
const AnswerScene = () => (
  <div className="relative pb-12">
    <div data-story-chat="">
      <ChatPreview messages={aiAssistant.conversation} />
    </div>
    <div
      data-story-booked=""
      className="absolute right-4 bottom-0 left-12 flex items-center gap-2.5 rounded-2xl border border-primary bg-card px-4 py-3 shadow-lg shadow-elevation"
    >
      <CheckCircleIcon
        aria-hidden="true"
        className="size-6 shrink-0 text-primary"
      />
      <span className="truncate">
        <span className="font-semibold">Job booked</span>
        <span className="text-muted-foreground"> · Thu 9am</span>
      </span>
    </div>
  </div>
);

const MarkScene = () => (
  <div aria-hidden="true" className="relative mx-auto aspect-square w-72">
    <span className="absolute inset-0 rounded-full border-2 border-border" />
    <span className="absolute inset-[16%] rounded-full border-2 border-input" />
    <span className="absolute inset-[33%] rounded-full border-2 border-primary" />
    <span className="absolute inset-[45%] rounded-full bg-primary" />
    <span
      data-story-ripple=""
      className="absolute inset-[40%] rounded-full border-2 border-primary opacity-0"
    />
    <span
      data-story-arrow-in=""
      className="absolute top-1/2 right-1/2 -translate-y-1/2 text-primary"
    >
      <ArrowLongRightIcon className="size-14 stroke-2" />
    </span>
  </div>
);

export const processScenes: Record<ProcessStepId, ComponentType> = {
  call: CallScene,
  design: DesignScene,
  build: BuildScene,
  launch: LaunchScene,
  answer: AnswerScene,
  mark: MarkScene,
};
