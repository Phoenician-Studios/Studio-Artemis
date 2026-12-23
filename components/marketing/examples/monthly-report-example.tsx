import type { ExampleProps } from "@/components/marketing/examples/example-business";
import { ExampleFrame } from "@/components/marketing/examples/example-frame";

const contactSources = [
  { name: "Your Google Business Profile", contacts: 21 },
  { name: "Your Google Ads", contacts: 11 },
  { name: "People who typed in your website", contacts: 6 },
] as const;

const totalContacts = contactSources.reduce(
  (total, { contacts }) => total + contacts,
  0,
);

const mostContacts = Math.max(
  ...contactSources.map(({ contacts }) => contacts),
);

export const MonthlyReportExample = ({
  isDetailed = false,
  className,
}: ExampleProps) => (
  <ExampleFrame
    title="A monthly report"
    badge="Example numbers"
    className={className}
  >
    <p className="font-heading text-xl leading-tight font-bold text-balance">
      {totalContacts} people called or sent a form this month. Most found you on
      Google.
    </p>
    <ul className="flex flex-col gap-3.5 text-[15px]">
      {contactSources.map(({ name, contacts }) => (
        <li key={name} className="flex flex-col gap-1.5">
          <span className="flex justify-between gap-4 leading-normal">
            {name}
            <strong className="tabular-nums">{contacts}</strong>
          </span>
          <span aria-hidden="true" className="h-2 bg-secondary">
            <span
              className="block h-full bg-primary"
              style={{ width: `${(contacts / mostContacts) * 100}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
    {isDetailed && (
      <p className="border-t border-border pt-4 text-[15px] leading-normal text-prose-foreground">
        <strong className="text-foreground">What we would do next.</strong> Your
        water heater page gets the most visits and the fewest calls. We suggest
        moving the phone number to the top of it.
      </p>
    )}
  </ExampleFrame>
);
