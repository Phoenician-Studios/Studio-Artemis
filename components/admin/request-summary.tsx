import { Detail } from "@/components/content/detail";
import {
  budgetLabel,
  describeServices,
  timelineLabel,
} from "@/lib/content/project-request-options";
import {
  describeCampaign,
  referralSourceLabel,
} from "@/lib/content/lead-sources";
import { formatDate } from "@/lib/format/date";
import type { ProjectRequest } from "@/lib/types/models";

const linkClassName = "text-primary hover:text-primary-hover";

const notGiven = <span className="text-subtle-foreground">Not given</span>;

export const RequestSummary = ({ request }: { request: ProjectRequest }) => (
  <div className="flex flex-col gap-8">
    <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <Detail term="Email">
        <a href={`mailto:${request.email}`} className={linkClassName}>
          {request.email}
        </a>
      </Detail>
      <Detail term="Phone">
        {request.phone ? (
          <a href={`tel:${request.phone}`} className={linkClassName}>
            {request.phone}
          </a>
        ) : (
          notGiven
        )}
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
          notGiven
        )}
      </Detail>
      <Detail term="Account">{request.uid ? "Signed in" : "Guest"}</Detail>
      <Detail term="Services">
        {describeServices(request.services) || notGiven}
      </Detail>
      {request.budget && (
        <Detail term="Budget">{budgetLabel(request.budget)}</Detail>
      )}
      {request.timeline && (
        <Detail term="Timeline">{timelineLabel(request.timeline)}</Detail>
      )}
      <Detail term="Heard about us">
        {request.referralSource
          ? referralSourceLabel(request.referralSource)
          : notGiven}
      </Detail>
      {request.campaign && (
        <Detail term="Campaign link">
          {describeCampaign(request.campaign)}
        </Detail>
      )}
      <Detail term="Received">{formatDate(request.createdAt)}</Detail>
    </dl>
    {request.estimate && (
      <div className="flex flex-col gap-2">
        <h3 className="text-sm text-subtle-foreground">
          Price from the calculator
        </h3>
        <p className="whitespace-pre-line text-prose-foreground">
          {request.estimate}
        </p>
      </div>
    )}
    <div className="flex flex-col gap-2">
      <h3 className="text-sm text-subtle-foreground">Message</h3>
      <p className="whitespace-pre-line text-prose-foreground">
        {request.problem}
      </p>
    </div>
  </div>
);
