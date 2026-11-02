import {
  ArrowPathIcon,
  CalendarDaysIcon,
  MagnifyingGlassIcon,
  PhoneArrowDownLeftIcon,
  RocketLaunchIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import type { FeatureItem } from "@/lib/content/types";

export const helpTopics: readonly FeatureItem[] = [
  {
    title: "Your first website",
    description:
      "Never had a site? Start with one clean page for $250 and add more as the business grows.",
    icon: RocketLaunchIcon,
  },
  {
    title: "Showing up on Google",
    description:
      "A Google Business Profile, local search basics and pages written around what nearby customers type.",
    icon: MagnifyingGlassIcon,
  },
  {
    title: "Catching every call",
    description:
      "An AI receptionist picks up when you're on a job, answers common questions and books the work.",
    icon: PhoneArrowDownLeftIcon,
  },
  {
    title: "Booking and payments online",
    description:
      "Let customers pick a time, request a quote or pay a deposit without waiting on a callback.",
    icon: CalendarDaysIcon,
  },
  {
    title: "Fixing a dated site",
    description:
      "Rebuild a slow or hard-to-read website so it loads fast and works on every phone.",
    icon: ArrowPathIcon,
  },
  {
    title: "Keeping it running",
    description:
      "Hosting, updates, backups and small edits handled for you, so the website never becomes a chore.",
    icon: WrenchScrewdriverIcon,
  },
];
