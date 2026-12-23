import { CheckCircleIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  saveSignUpPrefill,
  type SignUpPrefill,
} from "@/lib/auth/sign-up-prefill";
import { routes } from "@/lib/routes";

type ContactSentProps = {
  bookingUrl?: string;
  sender: SignUpPrefill;
  isSignedIn: boolean;
  /** An agreement for the price they sent is ready for them to sign. */
  canSign: boolean;
};

type NextStep = { text: string; label: string; href: string };

const nextStepFor = ({
  isSignedIn,
  canSign,
}: Pick<ContactSentProps, "isSignedIn" | "canSign">): NextStep => {
  if (isSignedIn) {
    return canSign
      ? {
          text: "Ready to go? Your agreement is in your portal. Review it, sign and pay whenever you like.",
          label: "Review and sign",
          href: routes.portalRequests,
        }
      : {
          text: "You can follow this request in your portal.",
          label: "Open your portal",
          href: routes.portalRequests,
        };
  }
  return {
    text: canSign
      ? "Ready to go? Create your account to review your agreement, sign and pay online. Your price will be waiting for you."
      : "Want to follow this online? Create an account with the same email and it will be waiting for you.",
    label: "Create your account",
    href: routes.signUp,
  };
};

/** Takes the form's place, and its focus, once the message is sent. */
export const ContactSent = ({
  bookingUrl,
  sender,
  isSignedIn,
  canSign,
}: ContactSentProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextStep = nextStepFor({ isSignedIn, canSign });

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
      <p className="text-muted-foreground">{nextStep.text}</p>
      <div className="flex flex-wrap gap-3">
        <Button
          asChild
          variant={canSign || !bookingUrl ? "default" : "outline"}
        >
          <Link
            href={nextStep.href}
            onClick={isSignedIn ? undefined : () => saveSignUpPrefill(sender)}
          >
            {nextStep.label}
          </Link>
        </Button>
        {bookingUrl && (
          <Button asChild variant={canSign ? "outline" : "default"}>
            <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
              Book a call
            </a>
          </Button>
        )}
      </div>
    </div>
  );
};
