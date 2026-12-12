import {
  RocketLaunchIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { AddWorkItemDialog } from "@/components/portal/add-work-item-dialog";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";
import type { IconComponent } from "@/lib/content/types";
import { startProjectLink } from "@/lib/site-config";

// The control holds only the title, so its accessible name matches its visible
// text; its ::after stretches over the card so the whole card is clickable.
const stretchedControlClassName =
  "cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-2xl";

type ActionCardProps = {
  icon: IconComponent;
  description: string;
  descriptionId: string;
  // The card's link or button, holding the title.
  children: ReactNode;
};

const ActionCard = ({
  icon: Icon,
  description,
  descriptionId,
  children,
}: ActionCardProps) => (
  <div className="relative flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/60 hover:bg-secondary/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
      <Icon aria-hidden className="size-6" />
    </span>
    <div className="flex flex-col gap-1">
      <span className="font-heading text-lg font-bold">{children}</span>
      <p id={descriptionId} className="text-[15px] text-muted-foreground">
        {description}
      </p>
    </div>
  </div>
);

const StartProjectCard = () => {
  const descriptionId = useId();
  return (
    <ActionCard
      icon={RocketLaunchIcon}
      description="A website, web app, mobile app or AI assistant. Tell the studio what you need and get a quote."
      descriptionId={descriptionId}
    >
      <Link
        href={startProjectLink.href}
        aria-describedby={descriptionId}
        className={stretchedControlClassName}
      >
        Start a new project
      </Link>
    </ActionCard>
  );
};

const RequestChangeCard = ({ onAdd }: { onAdd: SubmitWorkItem }) => {
  const descriptionId = useId();
  return (
    <ActionCard
      icon={WrenchScrewdriverIcon}
      description="A new feature, a fix or a content change to a project you have. It joins your list of changes."
      descriptionId={descriptionId}
    >
      <AddWorkItemDialog
        onAdd={onAdd}
        trigger={
          <button
            type="button"
            aria-describedby={descriptionId}
            className={stretchedControlClassName}
          >
            Request a change or report a bug
          </button>
        }
      />
    </ActionCard>
  );
};

type RequestActionsProps = { onAddWorkItem: SubmitWorkItem };

/** The two ways to ask the studio for work, side by side. */
export const RequestActions = ({ onAddWorkItem }: RequestActionsProps) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <StartProjectCard />
    <RequestChangeCard onAdd={onAddWorkItem} />
  </div>
);
