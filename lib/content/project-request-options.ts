import type { BudgetId, ServiceId, TimelineId } from "@/lib/types/models";

export type ProjectOption<Id extends string> = {
  id: Id;
  label: string;
};

export type ServiceOption = ProjectOption<ServiceId> & {
  description: string;
};

export const serviceOptions: readonly ServiceOption[] = [
  {
    id: "website",
    label: "Website",
    description: "Marketing site, landing pages, SEO",
  },
  {
    id: "web-app",
    label: "Web application",
    description: "Portals, dashboards, SaaS",
  },
  { id: "mobile-app", label: "Mobile app", description: "iOS and Android" },
  {
    id: "ai-assistant",
    label: "AI phone or chat assistant",
    description: "Answer calls, book jobs, capture leads",
  },
];

export const budgetOptions: readonly ProjectOption<BudgetId>[] = [
  { id: "under-5k", label: "Under $5k" },
  { id: "5k-10k", label: "$5k–10k" },
  { id: "10k-25k", label: "$10k–25k" },
  { id: "25k-plus", label: "$25k+" },
  { id: "not-sure", label: "Not sure yet" },
];

export const timelineOptions: readonly ProjectOption<TimelineId>[] = [
  { id: "asap", label: "ASAP" },
  { id: "1-3-months", label: "1–3 months" },
  { id: "3-6-months", label: "3–6 months" },
  { id: "flexible", label: "Flexible" },
];

type ProjectPicks = {
  services: readonly ServiceId[];
  budget?: BudgetId;
  timeline?: TimelineId;
};

const labelOf = <Id extends string>(
  options: readonly ProjectOption<Id>[],
  id: Id | undefined,
) => options.find((option) => option.id === id)?.label;

export const describeServices = (services: readonly ServiceId[]) =>
  serviceOptions
    .filter(({ id }) => services.includes(id))
    .map(({ label }) => label)
    .join(", ");

export const budgetLabel = (budget: BudgetId) => labelOf(budgetOptions, budget);

export const timelineLabel = (timeline: TimelineId) =>
  labelOf(timelineOptions, timeline);

export const describeProjectPicks = ({
  services,
  budget,
  timeline,
}: ProjectPicks) =>
  [
    describeServices(services) || "Nothing selected",
    labelOf(budgetOptions, budget),
    labelOf(timelineOptions, timeline),
  ]
    .filter(Boolean)
    .join(" · ");
