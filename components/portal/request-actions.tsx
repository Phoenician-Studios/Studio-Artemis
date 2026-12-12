import {
  RocketLaunchIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useId } from "react";
import { AddWorkItemDialog } from "@/components/portal/add-work-item-dialog";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";
import type { IconComponent } from "@/lib/content/types";
import { startProjectLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";

type ActionCardContentProps = {
  icon: IconComponent;
  title: string;
  description: string;
  titleId: string;
  descriptionId: string;
};

const actionCardClassName =
  "flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-6 text-left transition-colors outline-none hover:border-primary/60 hover:bg-secondary/40 focus-visible:ring-3 focus-visible:ring-ring/50";

// The title names the card and the description describes it, so a screen
// reader hears "Start a new project, link" rather than the whole card.
const useActionCardIds = () => {
  const id = useId();
  return { titleId: `${id}-title`, descriptionId: `${id}-description` };
};

const ActionCardContent = ({
  icon: Icon,
  title,
  description,
  titleId,
  descriptionId,
}: ActionCardContentProps) => (
  <>
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
      <Icon aria-hidden className="size-6" />
    </span>
    <span className="flex flex-col gap-1">
      <span id={titleId} className="font-heading text-lg font-bold">
        {title}
      </span>
      <span id={descriptionId} className="text-[15px] text-muted-foreground">
        {description}
      </span>
    </span>
  </>
);

const StartProjectCard = () => {
  const ids = useActionCardIds();
  return (
    <Link
      href={startProjectLink.href}
      aria-labelledby={ids.titleId}
      aria-describedby={ids.descriptionId}
      className={actionCardClassName}
    >
      <ActionCardContent
        icon={RocketLaunchIcon}
        title="Start a new project"
        description="A website, web app, mobile app or AI assistant. Tell the studio what you need and get a quote."
        {...ids}
      />
    </Link>
  );
};

const RequestChangeCard = ({ onAdd }: { onAdd: SubmitWorkItem }) => {
  const ids = useActionCardIds();
  return (
    <AddWorkItemDialog
      onAdd={onAdd}
      trigger={
        <button
          type="button"
          aria-labelledby={ids.titleId}
          aria-describedby={ids.descriptionId}
          className={cn(actionCardClassName, "cursor-pointer")}
        >
          <ActionCardContent
            icon={WrenchScrewdriverIcon}
            title="Request a change or report a bug"
            description="A new feature, a fix or a content change to a project you have. It joins your list of changes."
            {...ids}
          />
        </button>
      }
    />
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
