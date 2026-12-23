import type { Agreement, AgreementSignature } from "@/lib/types/models";

export const aSignature = (
  overrides: Partial<AgreementSignature> = {},
): AgreementSignature => ({
  name: "Grace Hopper",
  email: "grace@example.com",
  uid: "grace-uid",
  signedAt: new Date("2026-12-02T15:00:00.000Z"),
  document: {
    title: "Services Agreement",
    sections: [
      {
        heading: "1. What we will do",
        blocks: [
          {
            kind: "list",
            items: [{ lead: "Marketing website:", text: "Up to 3 pages." }],
          },
          { kind: "paragraph", text: "These are the signed words." },
        ],
      },
    ],
  },
  ...overrides,
});

// A website and its hosting, priced and ready to sign.
export const anAgreement = (overrides: Partial<Agreement> = {}): Agreement => ({
  scope: [{ name: "Marketing website", details: "Up to 3 pages." }],
  includesWebsite: true,
  oneTimeLines: [{ name: "Marketing website", amount: 59_900 }],
  monthlyLines: [{ name: "Website hosting", amount: 900 }],
  needsFinalPrice: false,
  pricedAt: new Date("2026-12-01T12:00:00.000Z"),
  ...overrides,
});
