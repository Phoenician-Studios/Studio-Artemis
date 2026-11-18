import { PhoneIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { minutesLeftLabel } from "@/lib/content/demo-access";
import { phoneDemo } from "@/lib/content/demo-phone";
import { formatPhoneNumber, telHref } from "@/lib/format/phone-number";
import { hasDemoMinutesLeft } from "@/lib/receptionist/demo-minutes";
import type { DemoGrant } from "@/lib/types/models";

type PhoneDemoProps = {
  grant: DemoGrant;
  // E.164; decided on the server, unset until Twilio and the receptionist are
  // configured.
  phoneNumber?: string;
};

type DetailProps = { label: string; children: ReactNode };

const Detail = ({ label, children }: DetailProps) => (
  <div className="flex flex-col gap-1">
    <dt className="text-sm text-subtle-foreground">{label}</dt>
    <dd className="font-heading text-2xl font-bold">{children}</dd>
  </div>
);

/** The number to call and the code that proves the caller holds the grant. */
export const PhoneDemo = ({ grant, phoneNumber }: PhoneDemoProps) => {
  if (!phoneNumber || !grant.phoneCode) {
    return <p className="text-muted-foreground">{phoneDemo.comingSoon}</p>;
  }
  if (!hasDemoMinutesLeft(grant)) {
    return <p className="text-muted-foreground">{phoneDemo.noMinutes}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{phoneDemo.intro}</p>
      <dl className="flex flex-wrap gap-x-10 gap-y-4 rounded-2xl border border-border bg-background p-4">
        <Detail label={phoneDemo.codeLabel}>
          <span className="tracking-[0.2em] tabular-nums">
            {grant.phoneCode}
          </span>
        </Detail>
        <Detail label={phoneDemo.minutesLabel}>
          {minutesLeftLabel(grant)} of {grant.minutesBudget}
        </Detail>
      </dl>
      <div>
        <Button asChild>
          <a href={telHref(phoneNumber)}>
            <PhoneIcon aria-hidden />
            {phoneDemo.numberLabel} {formatPhoneNumber(phoneNumber)}
          </a>
        </Button>
      </div>
      <p className="text-sm text-subtle-foreground">{phoneDemo.privacyNote}</p>
    </div>
  );
};
