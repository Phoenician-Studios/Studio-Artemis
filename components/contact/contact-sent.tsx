import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

type ContactSentProps = { bookingUrl?: string };

/** Takes the form's place, and its focus, once the message is sent. */
export const ContactSent = ({ bookingUrl }: ContactSentProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="flex flex-col items-start gap-4">
      <CheckCircleIcon aria-hidden="true" className="size-12 text-primary" />
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="font-heading text-2xl font-bold outline-none"
      >
        Message sent.
      </h2>
      <p className="text-muted-foreground">
        We&apos;ll reply within one business day.
        {bookingUrl &&
          " Want to skip the wait? Pick a time for a free 30-minute call."}
      </p>
      {bookingUrl && (
        <Button asChild>
          <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
            Book a call
          </a>
        </Button>
      )}
    </div>
  );
};
