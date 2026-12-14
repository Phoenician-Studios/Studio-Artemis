"use client";

import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import { useId, useState, type ReactNode } from "react";
import { AdminSection } from "@/components/admin/admin-section";

type CollapsibleAdminSectionProps = {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
};

/**
 * An admin section whose heading folds its content away, for long lists the
 * admin scrolls past. Collapsed content stays mounted, so state such as a
 * selection survives.
 */
export const CollapsibleAdminSection = ({
  title,
  actions,
  children,
}: CollapsibleAdminSectionProps) => {
  const [isOpen, setIsOpen] = useState(true);
  const contentId = useId();
  return (
    <AdminSection
      title={
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={() => setIsOpen((open) => !open)}
          className="flex cursor-pointer items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ChevronDownIcon
            aria-hidden
            className={cn(
              "size-5 text-muted-foreground transition-transform",
              !isOpen && "-rotate-90",
            )}
          />
          {title}
        </button>
      }
      actions={actions}
    >
      <div id={contentId} hidden={!isOpen}>
        {children}
      </div>
    </AdminSection>
  );
};
