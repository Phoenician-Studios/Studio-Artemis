import { useId } from "react";
import { CallLeadDetails } from "@/components/receptionist/call-lead-details";
import type { EndedCall } from "@/lib/types/models";

type CallSummaryCardProps = { endedCall: EndedCall; title?: string };

/** What the visitor sees after hanging up: the notes and what was taken. */
export const CallSummaryCard = ({
  endedCall,
  title = "Call summary",
}: CallSummaryCardProps) => {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 rounded-2xl border border-border bg-background p-5"
    >
      <h4 id={headingId} className="font-heading text-lg font-bold">
        {title}
      </h4>
      <p className="text-prose-foreground">{endedCall.summary}</p>
      {endedCall.lead && <CallLeadDetails lead={endedCall.lead} />}
    </section>
  );
};
