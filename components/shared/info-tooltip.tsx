"use client";

import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { useState, type MouseEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type InfoTooltipProps = {
  // The button's accessible name, like "About importing a sheet".
  label: string;
  children: ReactNode;
};

/** An info icon that explains the control next to it. */
export const InfoTooltip = ({ label, children }: InfoTooltipProps) => {
  const [open, setOpen] = useState(false);

  // Tooltips open on hover and focus, which a touch screen has neither of, so
  // a tap opens it too. Radix closes a tooltip on click unless prevented.
  const openOnTap = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setOpen(true);
  };

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          onClick={openOnTap}
          className="text-muted-foreground hover:text-foreground"
        >
          <InformationCircleIcon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
};
