import {
  RocketLaunchIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useId } from "react";
import type { IconComponent } from "@/lib/content/types";
import { portalRequestsHref, type RequestsTab } from "@/lib/routes";
import { cn } from "@/lib/utils";

type ActionCardProps = {
  tab: RequestsTab;
  current: boolean;
  icon: IconComponent;
  title: string;
  description: string;
};

// Each card opens its tab, where the actual actions live. The link holds only
// the title, so its accessible name matches its visible text; its ::after
// stretches over the card so the whole card is clickable.
const ActionCard = ({
  tab,
  current,
  icon: Icon,
  title,
  description,
}: ActionCardProps) => {
  const descriptionId = useId();
  return (
    <div
      className={cn(
        "relative flex h-full items-start gap-4 rounded-2xl border bg-card p-6 transition-colors hover:border-primary/60 hover:bg-secondary/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
        current ? "border-primary" : "border-border",
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <Link
          href={portalRequestsHref(tab)}
          aria-current={current ? "page" : undefined}
          aria-describedby={descriptionId}
          className="font-heading text-lg font-bold outline-none after:absolute after:inset-0 after:rounded-2xl"
        >
          {title}
        </Link>
        <p id={descriptionId} className="text-[15px] text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  );
};

type RequestActionsProps = { current: RequestsTab };

/** The two ways to ask the studio for work, each opening its tab. */
export const RequestActions = ({ current }: RequestActionsProps) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <ActionCard
      tab="projects"
      current={current === "projects"}
      icon={RocketLaunchIcon}
      title="Start a new project"
      description="A website, web app, mobile app or AI assistant. Tell the studio what you need and get the price in writing."
    />
    <ActionCard
      tab="changes"
      current={current === "changes"}
      icon={WrenchScrewdriverIcon}
      title="Request a change or report a bug"
      description="A new feature, a fix or a content change to a project you have. Add one, or bulk upload many from a sheet."
    />
  </div>
);
