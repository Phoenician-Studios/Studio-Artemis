import type { StaticImageData } from "next/image";
import balmaMotorsScreenshot from "@/public/images/work/balma-motors.webp";
import cenkReklamScreenshot from "@/public/images/work/cenk-reklam.webp";
import coffeeShopScreenshot from "@/public/images/work/coffee-shop.webp";
import originSupplyPartnersScreenshot from "@/public/images/work/origin-supply-partners.webp";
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
  /** Badge for work that isn't a launched client product. */
  status?: "In development" | "Template";
  /** The live product, only for work deployed on its own domain. */
  siteUrl?: `https://${string}`;
};

/** A client's site that visitors can open. */
export type LiveCaseStudy = CaseStudy & Required<Pick<CaseStudy, "siteUrl">>;

export const balmaMotors = {
  title: "Balma Motors",
  siteUrl: "https://balmamotors.com",
  category: "Local business website",
  summary:
    "A website for a family-run used car dealership in Anniston, Alabama, formerly S&L Auto Sales. Shoppers browse the lot, filter by budget and book a test drive in two taps, with financing and trade-in requests built in.",
  screenshot: {
    src: balmaMotorsScreenshot,
    alt: "Balma Motors on desktop and phone: the newest cars on the lot with prices and monthly estimates, beside the mobile home page with its Book a test drive, Text and Call bar",
  },
} as const satisfies LiveCaseStudy;

const southeasternElectrical = {
  title: "Southeastern Electrical Services",
  siteUrl: "https://seselectric.org",
  category: "Local business website",
  summary:
    "A fast, mobile-first website for a local electrical contractor, built to turn visitors into service calls and quote requests.",
  screenshot: {
    src: southeasternElectricalScreenshot,
    alt: "Southeastern Electrical Services home page with an electrician working on a breaker panel",
  },
} as const satisfies LiveCaseStudy;

export const originSupplyPartners = {
  title: "Origin Supply Partners",
  siteUrl: "https://www.originsupply.co",
  category: "B2B business website",
  summary:
    "A website for a manufacturing supply firm that connects manufacturers with partners for CNC machining, castings, forgings and logistics, at home and abroad.",
  screenshot: {
    src: originSupplyPartnersScreenshot,
    alt: "Origin Supply Partners home page with an illustrated factory line beside the headline",
  },
} as const satisfies LiveCaseStudy;

const cenkReklam = {
  title: "Cenk Reklam",
  siteUrl: "https://cenkreklam.com.tr",
  category: "Bilingual business website",
  summary:
    "A website for a sign workshop in İzmir: channel letters, illuminated signs, vehicle wraps and window graphics. Turkish and English, with light and dark themes.",
  screenshot: {
    src: cenkReklamScreenshot,
    alt: "Cenk Reklam home page side by side: the Turkish site in the light theme and the English site in the dark theme, each with a glowing CENK channel-letter sign",
  },
} as const satisfies LiveCaseStudy;

export const caseStudies: readonly CaseStudy[] = [
  balmaMotors,
  southeasternElectrical,
  originSupplyPartners,
  cenkReklam,
  {
    title: "Soccerville",
    siteUrl: "https://www.soccerville.club",
    category: "Sports platform",
    summary:
      "A team builder for soccer groups: players set their availability and profiles, admins build balanced teams. Web app plus native iOS and Android app.",
    screenshot: {
      src: soccervilleScreenshot,
      alt: "Three Soccerville phone screens: sign-in, a match page with the RSVP headcount, and players split into balanced teams on a pitch",
    },
  },
  {
    title: "StoryTurn",
    siteUrl: "https://www.storyturn.app",
    category: "Family web app",
    summary:
      "Know whose night it is for bedtime reading. Families rotate reading nights, share a book library, log what they read and get calendar invites.",
    screenshot: {
      src: storyTurnScreenshot,
      alt: "Two StoryTurn phone screens of the Tonight page, one in the light theme and one in the dark theme: Jordan read tonight, and Alex reads tomorrow at 19:30 with three books stacked on a shelf",
    },
  },
  {
    title: "The Daily Grind",
    category: "Restaurant & coffee shop website",
    status: "Template",
    summary:
      "A ready-to-brand site for cafés and restaurants: a tabbed menu with prices, the story behind the place, reviews, opening hours and online ordering.",
    screenshot: {
      src: coffeeShopScreenshot,
      alt: "The Daily Grind coffee shop home page with the headline Where Every Cup Tells a Story",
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
];

export type FeaturedClient = {
  caseStudy: LiveCaseStudy;
  /** Shorter than the case study's own summary. */
  summary: string;
};

/** The homepage's three, the first shown largest. */
export const featuredClients: readonly [FeaturedClient, ...FeaturedClient[]] = [
  {
    caseStudy: balmaMotors,
    summary:
      "A family-run used car dealership in Anniston, Alabama. Shoppers browse the lot, filter by budget and book a test drive in two taps.",
  },
  {
    caseStudy: southeasternElectrical,
    summary:
      "A local electrical contractor. The site turns visitors into service calls and quote requests.",
  },
  {
    caseStudy: cenkReklam,
    summary:
      "A sign workshop in İzmir, Türkiye. The site runs in Turkish and English.",
  },
];
