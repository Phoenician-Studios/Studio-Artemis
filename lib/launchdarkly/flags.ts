// The flags this site reads, by their key in LaunchDarkly.
export const flagKeys = {
  // Publishes the prices: the pricing page, its links and the homepage's
  // pricing section.
  showPricing: "show-pricing",
} as const;

export type FlagKey = (typeof flagKeys)[keyof typeof flagKeys];
