import type {
  BudgetId,
  ProjectRequest,
  ServiceId,
  TimelineId,
} from "@/lib/types/models";
import { offeredBudgetIds } from "@/lib/validation/project-request";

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

const budgetLabels: Record<BudgetId, string> = {
  "under-1k": "Under $1k",
  "1k-2500": "$1k–2.5k",
  "2500-5k": "$2.5k–5k",
  "5k-10k": "$5k–10k",
  "10k-25k": "$10k–25k",
  "25k-plus": "$25k+",
  "not-sure": "Not sure yet",
  "under-5k": "Under $5k",
};

export const budgetOptions: readonly ProjectOption<BudgetId>[] =
  offeredBudgetIds.map((id) => ({ id, label: budgetLabels[id] }));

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

// How admins and the client name a project everywhere it's listed.
export const projectTitle = ({
  title,
  services,
}: Pick<ProjectRequest, "services"> & Partial<Pick<ProjectRequest, "title">>) =>
  title ?? describeServices(services);

export const budgetLabel = (budget: BudgetId) => budgetLabels[budget];

export const timelineLabel = (timeline: TimelineId) =>
  labelOf(timelineOptions, timeline);

export const describeProjectPicks = ({
  services,
  budget,
  timeline,
}: ProjectPicks) =>
  [
    describeServices(services) || "Nothing selected",
    budget && budgetLabel(budget),
    labelOf(timelineOptions, timeline),
  ]
    .filter(Boolean)
    .join(" · ");
