import { BellAlertIcon } from "@heroicons/react/24/outline";
import { useId, type ReactNode } from "react";
import { formatDate } from "@/lib/format/date";

type PendingRequestBannerProps = {
  // What the studio asks for, in one sentence. Names the banner's region.
  message: ReactNode;
  sentAt: Date;
  // The Pay or Start button, plus any link to more detail.
  actions: ReactNode;
};

// Something the studio asked the client to pay or start: a one-time payment
// request or a monthly plan. Shown until it is settled, so it reads like a
// notification.
export const PendingRequestBanner = ({
  message,
  sentAt,
  actions,
}: PendingRequestBannerProps) => {
  const messageId = useId();

  return (
    <section
      aria-labelledby={messageId}
      className="flex flex-col gap-4 rounded-2xl border border-primary/50 bg-card p-5 sm:flex-row sm:items-center"
    >
      <BellAlertIcon aria-hidden className="size-6 shrink-0 text-primary" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p id={messageId} className="font-medium text-pretty">
          {message}
        </p>
        <p className="text-sm text-muted-foreground">
          Sent {formatDate(sentAt)}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-3">{actions}</div>
    </section>
  );
};

// Stacks a page's pending requests; renders nothing when there are none.
export const PendingRequestStack = ({ children }: { children: ReactNode[] }) =>
  children.length > 0 && <div className="flex flex-col gap-3">{children}</div>;
