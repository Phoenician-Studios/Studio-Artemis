import type { ReactNode } from "react";
import type { WebsitePageId } from "@/lib/content/pricing";
import { cn } from "@/lib/utils";

const servicesShown = ["Water heaters", "Leak repair", "Drain cleaning"];
const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const times = ["8 AM", "11 AM", "2 PM"];

const slotClassName =
  "rounded-sm border border-border px-2 py-1.5 text-center text-xs";

const LandingPage = () => (
  <>
    <p className="bg-primary/15 px-3.5 py-4 font-heading text-lg leading-tight font-bold">
      Leaks fixed today,
      <br />
      not next week.
    </p>
    <div className="flex gap-3 p-3.5">
      <span className="size-15 shrink-0 rounded-sm bg-secondary" />
      <div className="flex flex-1 flex-col gap-2 text-sm font-semibold">
        About us
        <span className="h-1.5 w-full rounded-full bg-secondary" />
        <span className="h-1.5 w-3/5 rounded-full bg-secondary" />
      </div>
    </div>
  </>
);

const ServicesPage = () => (
  <div className="flex flex-col gap-2 p-3.5 text-sm font-semibold">
    {servicesShown.map((service) => (
      <span
        key={service}
        className="rounded-sm border border-border px-3 py-1.5"
      >
        {service}
      </span>
    ))}
  </div>
);

const BookingPage = () => (
  <div className="flex flex-col gap-2 p-3.5">
    <p className="text-sm font-semibold">Pick a day and time</p>
    <div className="grid grid-cols-5 gap-1.5">
      {days.map((day) => (
        <span
          key={day}
          className={cn(
            slotClassName,
            day === "Wed" &&
              "border-primary bg-primary font-semibold text-primary-foreground",
          )}
        >
          {day}
        </span>
      ))}
    </div>
    <div className="flex gap-1.5">
      {times.map((time) => (
        <span
          key={time}
          className={cn(slotClassName, time === "11 AM" && "border-primary")}
        >
          {time}
        </span>
      ))}
    </div>
  </div>
);

const pages: Record<WebsitePageId, () => ReactNode> = {
  landing: LandingPage,
  services: ServicesPage,
  booking: BookingPage,
};

/** A small drawing of a made-up client's page. The text beside it says it all. */
export const WebsitePageExample = ({ page }: { page: WebsitePageId }) => {
  const Page = pages[page];

  return (
    <div
      aria-hidden="true"
      className="relative flex h-54 flex-col overflow-hidden rounded-lg border border-border bg-card"
    >
      <p className="flex justify-between gap-3 border-b border-border px-3.5 py-2 text-xs">
        <strong>Juniper Hollow</strong>
        <span className="flex gap-3 text-muted-foreground">
          <span>Services</span>
          <span>Book</span>
        </span>
      </p>
      <Page />
      <span className="absolute right-3 bottom-3 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground">
        Book now
      </span>
    </div>
  );
};
