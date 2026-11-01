import type { StaticImageData } from "next/image";
import soccervilleScreenshot from "@/public/images/work/soccerville.webp";
import southeasternElectricalScreenshot from "@/public/images/work/southeastern-electrical.webp";
import storyTurnScreenshot from "@/public/images/work/storyturn.webp";
import teamHangoutScreenshot from "@/public/images/work/team-hangout.webp";

/** A 16:9 capture of the product, described for screen readers. */
export type CaseStudyScreenshot = {
  src: StaticImageData;
  alt: string;
};

export type CaseStudy = {
  title: string;
  category: string;
  summary: string;
  screenshot: CaseStudyScreenshot;
  /** Shown as a badge when the product has not launched yet. */
  status?: string;
};

export const caseStudies: readonly CaseStudy[] = [
  {
    title: "Soccerville",
    category: "Sports platform",
    summary:
      "A team builder for soccer groups: players set their availability and profiles, admins build balanced teams. Web app plus native iOS and Android app.",
    screenshot: {
      src: soccervilleScreenshot,
      alt: "Soccerville match page with players split into balanced teams",
    },
  },
  {
    title: "StoryTurn",
    category: "Family web app",
    summary:
      "Know whose night it is for bedtime reading. Families rotate reading nights, share a book library, log what they read and get calendar invites.",
    screenshot: {
      src: storyTurnScreenshot,
      alt: "StoryTurn home page showing tonight's reader and the books lined up",
    },
  },
  {
    title: "Team Hangout",
    category: "Team app",
    status: "In development",
    summary:
      "A white-label team schedule app. Coaches create a team, invite players with a code and publish practices and matches. iOS and Android.",
    screenshot: {
      src: teamHangoutScreenshot,
      alt: "Three Team Hangout iPhone screens: household events, a team's attendance summary and the schedule",
    },
  },
  {
    title: "Southeastern Electrical Services",
    category: "Local business website",
    summary:
      "A fast, mobile-first website for a local electrical contractor, built to turn visitors into service calls and quote requests.",
    screenshot: {
      src: southeasternElectricalScreenshot,
      alt: "Southeastern Electrical Services home page with an electrician working on a breaker panel",
    },
  },
];
