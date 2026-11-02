import { CheckCircleIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import type { Ref } from "react";
import { StepHeading } from "@/components/intake/step-heading";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

type IntakeSuccessProps = {
  headingRef?: Ref<HTMLHeadingElement>;
  bookingUrl?: string;
};

export const IntakeSuccess = ({
  headingRef,
  bookingUrl,
}: IntakeSuccessProps) => (
  <div className="flex flex-col items-start gap-6 pt-4 sm:pt-12">
    <CheckCircleIcon className="size-14 text-primary" aria-hidden="true" />
    <StepHeading ref={headingRef} className="text-4xl sm:text-5xl">
      Request received.
    </StepHeading>
    <p className="text-[19px] text-muted-foreground">
      We&apos;ll reply within one business day.
      {bookingUrl &&
        " Want to skip the wait? Pick a time for a free 30-minute discovery call."}
    </p>
    <div className="flex flex-wrap gap-4">
      {bookingUrl && (
        <Button asChild size="lg">
          <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
            Book a call
          </a>
        </Button>
      )}
      <Button asChild size="lg" variant="outline" className="font-normal">
        <Link href={routes.home}>Back to site</Link>
      </Button>
    </div>
  </div>
);
