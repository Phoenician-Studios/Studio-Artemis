import { Detail } from "@/components/content/detail";
import { leadKindLabel } from "@/lib/content/receptionist-demo";
import type { CallLead } from "@/lib/types/models";

const notGiven = <span className="text-subtle-foreground">Not given</span>;

/** The contact details and request the receptionist took on a call. */
export const CallLeadDetails = ({ lead }: { lead: CallLead }) => (
  <dl className="grid gap-5 sm:grid-cols-2">
    <Detail term="Outcome">{leadKindLabel(lead.kind)}</Detail>
    <Detail term="Name">{lead.name}</Detail>
    <Detail term="Email">{lead.email ?? notGiven}</Detail>
    <Detail term="Phone">{lead.phone ?? notGiven}</Detail>
    <Detail term="Needs">{lead.need}</Detail>
    {lead.preferredTime && (
      <Detail term="Preferred time">{lead.preferredTime}</Detail>
    )}
  </dl>
);
