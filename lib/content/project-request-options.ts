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

export const serviceOptions: readonly ProjectOption<ServiceId>[] = [
  {
    id: "website",
    label: "Website",
  },
  {
    id: "google-business",
    label: "Google Business Profile",
  },
  {
    id: "google-ads",
    label: "Google Ads",
  },
  {
    id: "analytics",
    label: "Analytics",
  },
  {
    id: "admin-dashboard",
    label: "Admin dashboard",
  },
  {
    id: "ai-assistant",
    label: "AI phone or chat assistant",
  },
  {
    id: "logo",
    label: "Brand logo",
  },
  {
    id: "web-app",
    label: "Web application",
  },
  { id: "mobile-app", label: "Mobile app" },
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

export const describeServices = (services: readonly ServiceId[]) =>
  serviceOptions
    .filter(({ id }) => services.includes(id))
    .map(({ label }) => label)
    .join(", ");

// How admins and the client name a project everywhere it's listed.
export const projectTitle = ({
  title,
  services,
}: Pick<ProjectRequest, "services" | "title">) =>
  title ?? (describeServices(services) || "New inquiry");

export const budgetLabel = (budget: BudgetId) => budgetLabels[budget];

export const timelineLabel = (timeline: TimelineId) =>
  timelineOptions.find(({ id }) => id === timeline)?.label;
