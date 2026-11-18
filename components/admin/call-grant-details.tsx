import { Detail } from "@/components/content/detail";
import {
  demoGrantModeLabel,
  demoGrantState,
  demoGrantStateLabel,
} from "@/lib/content/demo-access";
import type { DemoGrant } from "@/lib/types/models";

type CallGrantDetailsProps = {
  grantId: string;
  grant: DemoGrant | undefined;
  now: Date;
};

// Chat time is charged in fractions of a minute.
const formatMinutes = (minutes: number) =>
  minutes.toFixed(1).replace(/\.0$/, "");

/** The demo grant a gated call ran under, and how much of it is used. */
export const CallGrantDetails = ({
  grantId,
  grant,
  now,
}: CallGrantDetailsProps) => (
  <dl className="grid gap-5 sm:grid-cols-2">
    <Detail term="Grant">
      <span className="break-all">{grantId}</span>
    </Detail>
    {grant ? (
      <>
        <Detail term="Access">{demoGrantModeLabel(grant.mode)}</Detail>
        <Detail term="Minutes used">
          {`${formatMinutes(grant.minutesUsed)} of ${grant.minutesBudget}`}
        </Detail>
        <Detail term="Status">
          {demoGrantStateLabel(demoGrantState(grant, now))}
        </Detail>
      </>
    ) : (
      <Detail term="Status">No longer on record</Detail>
    )}
  </dl>
);
