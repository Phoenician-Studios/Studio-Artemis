// The flags this site reads, by their key in LaunchDarkly.
export const flagKeys = {
  // Publishes the prices: the pricing page, its links and the homepage's
  // pricing section.
  showPricing: "show-pricing",
  // Lets clients sign the agreement for the price they sent, and holds that
  // project's payments until they do. Off until an attorney has approved the
  // wording in lib/agreements/agreement-document.ts.
  signAgreements: "sign-agreements",
} as const;

export type FlagKey = (typeof flagKeys)[keyof typeof flagKeys];
