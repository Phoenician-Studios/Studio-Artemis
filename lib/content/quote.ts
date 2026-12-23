import type { ServiceId } from "@/lib/types/models";

export type QuoteOption = {
  id: ServiceId;
  label: string;
  hint: string;
};

export const quoteOptions: readonly QuoteOption[] = [
  {
    id: "google-business",
    label: "Google Business Profile",
    hint: "Your listing on Search and Maps",
  },
  {
    id: "google-ads",
    label: "Google Ads",
    hint: "Paid spots at the top of Google",
  },
  { id: "analytics", label: "Analytics", hint: "Where your calls come from" },
  {
    id: "website",
    label: "Marketing website",
    hint: "New site, or a rebuild of yours",
  },
  {
    id: "admin-dashboard",
    label: "Admin dashboard",
    hint: "Manage leads, bookings or stock",
  },
  {
    id: "ai-assistant",
    label: "AI phone receptionist",
    hint: "Answers when you cannot",
  },
  {
    id: "logo",
    label: "Brand logo",
    hint: "A new one, or a cleaned-up version of yours",
  },
];

// The whole package starts ticked, so a visitor only removes what they have.
export const defaultQuotePicks: readonly ServiceId[] = [
  "google-business",
  "google-ads",
  "analytics",
  "website",
  "admin-dashboard",
  "ai-assistant",
];

export const quoteContents: readonly string[] = [
  "Each thing we will set up, in plain words",
  "What you pay once",
  "What you would pay monthly: website hosting, and any ongoing help you want",
  "What others charge: your domain name, priced by the name you choose, and any ad spend, which goes straight to Google",
];

export const quoteButtonLabel = (count: number) => {
  if (count === 0) return "Get a free quote";
  if (count === 1) return "Get a quote for 1 service";
  if (count === quoteOptions.length) return "Get a quote for all seven";
  return `Get a quote for ${count} services`;
};
