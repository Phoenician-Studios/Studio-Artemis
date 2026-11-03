import type { StaticImageData } from "next/image";
import southeasternElectricalScreenshot from "@/public/images/work/southeastern-electrical.webp";

export type ProcessStepId =
  "call" | "design" | "build" | "launch" | "answer" | "mark";

export type ProcessStep = {
  id: ProcessStepId;
  /** Short name on the step rail. */
  label: string;
  eyebrow: string;
  title: string;
  body: string;
};

export const processIntro = {
  eyebrow: "How we work",
  heading: "From first call to booked jobs.",
} as const;

export const processSteps: readonly ProcessStep[] = [
  {
    id: "call",
    label: "Call",
    eyebrow: "01 · Discovery call",
    title: "We start by listening.",
    body: "A free call about your business, your customers and what a win looks like for you.",
  },
  {
    id: "design",
    label: "Design",
    eyebrow: "02 · Design",
    title: "We sketch the shape of it.",
    body: "Pages and flows laid out around what your customers come for: calling, booking, buying.",
  },
  {
    id: "build",
    label: "Build",
    eyebrow: "03 · Build",
    title: "Then we build it for real.",
    body: "Fast, mobile-first and easy to find on Google.",
  },
  {
    id: "launch",
    label: "Launch",
    eyebrow: "04 · Launch",
    title: "It goes live on every screen.",
    body: "Phone, tablet and desktop, with hosting and care if you want us to keep it running.",
  },
  {
    id: "answer",
    label: "Answer",
    eyebrow: "05 · Answer",
    title: "It keeps working when you can't.",
    body: "An AI assistant picks up calls and chats, answers questions and books the job.",
  },
  {
    id: "mark",
    label: "Done",
    eyebrow: "Hits the mark",
    title: "That's the whole idea.",
    body: "A site that brings in work, and an assistant that never misses it.",
  },
];

export const isProcessStepId = (
  value: string | undefined,
): value is ProcessStepId => processSteps.some((step) => step.id === value);

/** A launched client site, shown being built and going live. */
export const processScreenshot: { src: StaticImageData; alt: string } = {
  src: southeasternElectricalScreenshot,
  alt: "Southeastern Electrical Services home page, a site we built and launched",
};
