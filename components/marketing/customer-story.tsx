import { ExampleBadge } from "@/components/marketing/examples/example-frame";
import { customerStory } from "@/lib/content/hero";
import { servicesById } from "@/lib/content/services";

/** The hero's Night Ink panel: one job, followed through all six services. */
export const CustomerStory = () => (
  <div
    data-theme="dark"
    className="flex flex-col gap-9 rounded-lg border border-border bg-background p-6 text-foreground sm:p-10"
  >
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-heading text-[26px] leading-[1.2] font-bold sm:text-[30px]">
        {customerStory.heading}
      </h2>
      <ExampleBadge>Example, with a made-up customer</ExampleBadge>
    </div>
    <ol className="grid gap-x-3.5 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
      {customerStory.steps.map(({ serviceId, time, title, description }) => {
        const Icon = servicesById[serviceId].icon;

        return (
          <li key={serviceId} className="flex gap-4 lg:flex-col lg:gap-4.5">
            <span
              aria-hidden="true"
              className="flex shrink-0 items-start gap-2.5 lg:items-center"
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Icon className="size-[22px]" />
              </span>
              <span className="hidden h-0.5 flex-1 bg-input lg:block" />
            </span>
            <div className="flex flex-col gap-1.5">
              <p className="text-[15px] leading-normal font-semibold text-primary">
                {time}
              </p>
              <h3 className="font-heading text-[19px] leading-tight font-bold lg:min-h-12">
                {title}
              </h3>
              <p className="text-[15px] leading-normal text-muted-foreground">
                {description}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  </div>
);
