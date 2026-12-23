import { ExampleBadge } from "@/components/marketing/examples/example-frame";
import { exampleBusiness } from "@/components/marketing/examples/example-business";
import { cn } from "@/lib/utils";

const fields = [
  { label: "Service", value: "Leak repair", isWide: true },
  { label: "Day", value: "Wednesday", isWide: false },
  { label: "Time", value: "11 AM", isWide: false },
  {
    label: "Name and phone",
    value: `Dana R., ${exampleBusiness.phone}`,
    isWide: true,
  },
] as const;

/** A picture of the booking form, not a form anyone can fill in. */
export const BookingFormExample = () => (
  <div
    data-theme="light"
    className="flex flex-col gap-4 rounded-lg border border-input bg-card p-5.5 leading-normal text-foreground"
  >
    <div className="flex items-center justify-between gap-3">
      <p className="font-heading text-xl font-bold">Book a visit</p>
      <ExampleBadge>Example</ExampleBadge>
    </div>
    <dl className="grid grid-cols-2 gap-3">
      {fields.map(({ label, value, isWide }) => (
        <div
          key={label}
          className={cn("flex flex-col gap-1", isWide && "col-span-2")}
        >
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="rounded-sm border border-input px-3 py-1.5 text-[15px]">
            {value}
          </dd>
        </div>
      ))}
    </dl>
    <p className="rounded-full bg-primary py-2.5 text-center font-semibold text-primary-foreground">
      Book it
    </p>
  </div>
);
