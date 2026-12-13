import type { ReactNode } from "react";
import { ProjectStatusBadge } from "@/components/portal/status-badge";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  budgetLabel,
  describeServices,
  timelineLabel,
} from "@/lib/content/project-request-options";
import { formatDate } from "@/lib/format/date";
import type { ProjectRequest } from "@/lib/types/models";
import { cn } from "@/lib/utils";

type DetailProps = { term: string; children: ReactNode; wide?: boolean };

const Detail = ({ term, children, wide = false }: DetailProps) => (
  <div className={cn("flex flex-col gap-1", wide && "sm:col-span-2")}>
    <dt className="text-sm text-muted-foreground">{term}</dt>
    <dd className="break-words whitespace-pre-line">{children}</dd>
  </div>
);

type RequestDetailsProps = { request: ProjectRequest };

export const RequestDetails = ({ request }: RequestDetailsProps) => (
  <Card className="gap-6 rounded-2xl py-6 [--card-spacing:--spacing(6)]">
    <CardHeader>
      <CardTitle className="text-lg font-bold">Project details</CardTitle>
      <CardAction>
        <ProjectStatusBadge project={request} />
      </CardAction>
    </CardHeader>
    <CardContent>
      <dl className="grid gap-6 sm:grid-cols-2">
        <Detail term="Services">{describeServices(request.services)}</Detail>
        <Detail term="Submitted">{formatDate(request.createdAt)}</Detail>
        <Detail term="Budget">{budgetLabel(request.budget)}</Detail>
        <Detail term="Timeline">{timelineLabel(request.timeline)}</Detail>
        <Detail term="Company">{request.company}</Detail>
        {request.website && (
          <Detail term="Website">
            <a
              href={request.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline-offset-4 hover:underline"
            >
              {request.website}
            </a>
          </Detail>
        )}
        <Detail term="What it should solve" wide>
          {request.problem}
        </Detail>
      </dl>
    </CardContent>
  </Card>
);
