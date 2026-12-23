import { EnvelopeIcon, PhoneIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

/** Calling and emailing, for visitors who would rather skip the form. */
export const ContactOptions = ({ className }: { className?: string }) => (
  <div className={cn("grid grid-cols-2 gap-3", className)}>
    <Button asChild variant="outline">
      <a href={siteConfig.phone.href}>
        <PhoneIcon aria-hidden="true" />
        Call us
      </a>
    </Button>
    <Button asChild variant="outline">
      <a href={`mailto:${siteConfig.email}`}>
        <EnvelopeIcon aria-hidden="true" />
        Email us
      </a>
    </Button>
  </div>
);
