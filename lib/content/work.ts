export type CaseStudy = {
  title: string;
  category: string;
  summary: string;
  /** Shown as a badge when the product has not launched yet. */
  status?: string;
};

export const caseStudies: readonly CaseStudy[] = [
  {
    title: "Soccerville",
    category: "Sports platform",
    summary:
      "A team builder for soccer groups: players set their availability and profiles, admins build balanced teams. Web app plus native iOS and Android app.",
  },
  {
    title: "StoryTurn",
    category: "Family web app",
    summary:
      "Know whose night it is for bedtime reading. Families rotate reading nights, share a book library, log what they read and get calendar invites.",
  },
  {
    title: "Team Hangout",
    category: "Team app",
    status: "In development",
    summary:
      "A white-label team schedule app. Coaches create a team, invite players with a code and publish practices and matches. iOS and Android.",
  },
  {
    title: "Southeastern Electrical Services",
    category: "Local business website",
    summary:
      "A fast, mobile-first website for a local electrical contractor, built to turn visitors into service calls and quote requests.",
  },
];
