"use client";

import {
  ChatBubbleLeftRightIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useId } from "react";
import type { SendContactRequest } from "@/components/contact/contact-form";
import { ContactOptions } from "@/components/contact/contact-options";
import { cornerButtonClassName } from "@/components/layout/corner-button-class-name";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

// Loaded when the panel opens, so pages don't carry the form up front.
const ContactForm = dynamic(() =>
  import("@/components/contact/contact-form").then((module) => ({
    default: module.ContactForm,
  })),
);

type ContactButtonProps = {
  onSubmit: SendContactRequest;
  bookingUrl?: string;
};

/** Stays in the corner of every public page and opens the ways to reach us. */
export const ContactButton = ({ onSubmit, bookingUrl }: ContactButtonProps) => {
  const headingId = useId();
  const pathname = usePathname();

  // The contact page already shows all of this.
  if (pathname === routes.contact) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          aria-label="Contact us"
          title="Contact us"
          className={cn(cornerButtonClassName, "z-40 size-14")}
        >
          <ChatBubbleLeftRightIcon aria-hidden="true" className="size-6" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={12}
        collisionPadding={16}
        aria-labelledby={headingId}
        // A stray tap on the page must not throw away a half-written message.
        onInteractOutside={(event) => event.preventDefault()}
        className="flex max-h-(--radix-popover-content-available-height) w-[min(400px,calc(100vw-2rem))] flex-col gap-5 overflow-y-auto p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id={headingId} className="font-heading text-2xl font-bold">
              Get in touch
            </h2>
            <p className="text-[15px] text-muted-foreground">
              Call, email or send a message. We reply within one business day.
            </p>
          </div>
          <PopoverClose asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close"
              className="-mt-2 -mr-2 shrink-0"
            >
              <XMarkIcon aria-hidden="true" />
            </Button>
          </PopoverClose>
        </div>
        <ContactOptions />
        <ContactForm onSubmit={onSubmit} bookingUrl={bookingUrl} />
      </PopoverContent>
    </Popover>
  );
};
