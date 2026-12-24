import {
  type Campaign,
  campaignParts,
  campaignSchema,
} from "@/lib/validation/campaign";

// In the tab's own storage: it is gone when the tab closes, and unlike a
// cookie it is only sent if the visitor writes to us.
const storageKey = "campaign";

const campaignIn = (search: string): Campaign | undefined => {
  const params = new URLSearchParams(search);
  const parts = campaignParts.flatMap((part) => {
    const value = params.get(`utm_${part}`)?.trim();
    return value ? [[part, value]] : [];
  });
  return parts.length > 0
    ? campaignSchema.parse(Object.fromEntries(parts))
    : undefined;
};

/** Keeps the tagged link a visitor arrived by, for the message they may send. */
export const rememberCampaign = () => {
  const campaign = campaignIn(window.location.search);
  if (!campaign) return;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(campaign));
  } catch {
    // Storage can be blocked or full. The form still asks how they found us.
  }
};

export const readCampaign = (): Campaign | undefined => {
  try {
    const stored = sessionStorage.getItem(storageKey);
    return stored
      ? campaignSchema.safeParse(JSON.parse(stored)).data
      : undefined;
  } catch {
    return undefined;
  }
};
