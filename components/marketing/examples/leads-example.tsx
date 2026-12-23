import type { ExampleProps } from "@/components/marketing/examples/example-business";
import { ExampleFrame } from "@/components/marketing/examples/example-frame";
import { Badge } from "@/components/ui/badge";

const leads = [
  {
    name: "Dana R.",
    request: "Water heater leaking. Phone call.",
    status: "New",
    isNew: true,
  },
  {
    name: "Marcus T.",
    request: "Quote for a bathroom. Website form.",
    status: "New",
    isNew: true,
  },
  {
    name: "Priya S.",
    request: "Drain cleaning. Booked online.",
    status: "Tuesday 9 AM",
    isNew: false,
  },
] as const;

export const LeadsExample = ({ className }: ExampleProps) => (
  <ExampleFrame title="Your leads" className={className}>
    <ul className="-mb-3">
      {leads.map(({ name, request, status, isNew }) => (
        <li
          key={name}
          className="flex items-center justify-between gap-4 border-t border-border py-3.5"
        >
          <span className="flex flex-col leading-normal">
            <strong className="text-base">{name}</strong>
            <span className="text-[15px] text-muted-foreground">{request}</span>
          </span>
          <Badge
            variant={isNew ? "default" : "secondary"}
            className="text-[13px] font-semibold"
          >
            {status}
          </Badge>
        </li>
      ))}
    </ul>
  </ExampleFrame>
);
