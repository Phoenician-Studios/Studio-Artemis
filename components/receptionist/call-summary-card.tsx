import { CallLeadDetails } from "@/components/receptionist/call-lead-details";
import type { EndedCall } from "@/lib/types/models";

/** What the visitor sees after hanging up: the notes and what was taken. */
export const CallSummaryCard = ({ endedCall }: { endedCall: EndedCall }) => (
  <section
    aria-labelledby="call-summary-heading"
    className="flex flex-col gap-5 rounded-2xl border border-border bg-background p-5"
  >
    <h4 id="call-summary-heading" className="font-heading text-lg font-bold">
      Call summary
    </h4>
    <p className="text-prose-foreground">{endedCall.summary}</p>
    {endedCall.lead && <CallLeadDetails lead={endedCall.lead} />}
  </section>
);
