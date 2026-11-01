import type { ReactNode } from "react";
import {
  budgetLabel,
  describeServices,
  timelineLabel,
} from "@/lib/content/project-request-options";
import { formatDate } from "@/lib/format/date";
import type { ProjectRequest } from "@/lib/types/models";

const Detail = ({ term, children }: { term: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1">
    <dt className="text-sm text-subtle-foreground">{term}</dt>
    <dd className="break-words">{children}</dd>
  </div>
);

const linkClassName = "text-primary hover:text-primary-hover";

export const RequestSummary = ({ request }: { request: ProjectRequest }) => (
  <div className="flex flex-col gap-8">
    <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <Detail term="Email">
        <a href={`mailto:${request.email}`} className={linkClassName}>
          {request.email}
        </a>
      </Detail>
      <Detail term="Website">
        {request.website ? (
          <a
            href={request.website}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClassName}
          >
            {request.website}
          </a>
        ) : (
          <span className="text-subtle-foreground">Not given</span>
        )}
      </Detail>
      <Detail term="Account">{request.uid ? "Signed in" : "Guest"}</Detail>
      <Detail term="Services">{describeServices(request.services)}</Detail>
      <Detail term="Budget">{budgetLabel(request.budget)}</Detail>
      <Detail term="Timeline">{timelineLabel(request.timeline)}</Detail>
      <Detail term="Received">{formatDate(request.createdAt)}</Detail>
    </dl>
    <div className="flex flex-col gap-2">
      <h3 className="text-sm text-subtle-foreground">What it should solve</h3>
      <p className="whitespace-pre-line text-prose-foreground">
        {request.problem}
      </p>
    </div>
  </div>
);
