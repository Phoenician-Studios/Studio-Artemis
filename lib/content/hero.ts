import type { BusinessServiceId } from "@/lib/content/services";

const headlineLead = "Everything your business needs online,";
const headlineAccent = "set up for you.";

// Shared by the homepage hero and the Open Graph image, so shared links match
// the site. The accent is colored, so it is kept apart from the lead.
export const heroContent = {
  eyebrow: "Google · Ads · Websites · AI receptionist",
  headlineLead,
  headlineAccent,
  headline: `${headlineLead} ${headlineAccent}`,
  description:
    "Studio Artemis is a small studio in Jacksonville, Alabama. We set up your Google Business Profile, Google Ads, analytics, website, admin dashboard and AI phone receptionist, and explain each one in plain English.",
} as const;

export type CustomerStoryStep = {
  serviceId: BusinessServiceId;
  time: string;
  title: string;
  description: string;
};

/** One made-up job, followed through all six services. */
export const customerStory: {
  heading: string;
  steps: readonly CustomerStoryStep[];
} = {
  heading: "One burst pipe, and how all six work together",
  steps: [
    {
      serviceId: "google-ads",
      time: "7:02 PM",
      title: "Google Ads",
      description:
        "A pipe bursts. Dana searches “plumber near me” and your ad is at the top.",
    },
    {
      serviceId: "google-business",
      time: "7:03 PM",
      title: "Google Business Profile",
      description:
        "Dana checks your hours, your photos and what other customers said.",
    },
    {
      serviceId: "website",
      time: "7:05 PM",
      title: "Website",
      description:
        "Your site opens fast on a phone. Dana reads about leak repair and taps Call.",
    },
    {
      serviceId: "ai-assistant",
      time: "7:06 PM",
      title: "AI phone receptionist",
      description:
        "You are at dinner. The receptionist answers and books 8 AM.",
    },
    {
      serviceId: "admin-dashboard",
      time: "7:09 PM",
      title: "Admin dashboard",
      description:
        "Name, number, address and the problem are saved on your list.",
    },
    {
      serviceId: "analytics",
      time: "Monday",
      title: "Analytics",
      description:
        "Your report shows the call came from the ad, so you know what the ad brought in.",
    },
  ],
};
