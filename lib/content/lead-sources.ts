import type { ProjectOption } from "@/lib/content/project-request-options";
import type { ReferralSource } from "@/lib/types/models";
import { type Campaign, campaignParts } from "@/lib/validation/campaign";
import { referralSources } from "@/lib/validation/project-request";

const labels: Record<ReferralSource, string> = {
  google: "Google search or Maps",
  "word-of-mouth": "A friend or another business",
  outreach: "You called or visited me",
  print: "A flyer or business card",
  social: "Facebook or other social media",
  other: "Somewhere else",
};

export const referralSourceOptions: readonly ProjectOption<ReferralSource>[] =
  referralSources.map((id) => ({ id, label: labels[id] }));

export const referralSourceLabel = (id: ReferralSource) => labels[id];

/** A tagged link in words, like "source door-hanger, medium print". */
export const describeCampaign = (campaign: Campaign) =>
  campaignParts
    .flatMap((part) => (campaign[part] ? [`${part} ${campaign[part]}`] : []))
    .join(", ");
