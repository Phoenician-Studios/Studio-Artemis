import { PhoneIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { contactLink, siteConfig } from "@/lib/site-config";

/** The main call to action, the contact form, with the phone number beside it. */
export const ContactActions = () => (
  <div className="flex flex-col gap-3.5 sm:flex-row">
    <Button asChild size="lg">
      <Link href={contactLink.href}>{contactLink.label}</Link>
    </Button>
    <Button
      asChild
      size="lg"
      variant="outline"
      className="border-subtle-foreground"
    >
      <a href={siteConfig.phone.href}>
        <PhoneIcon aria-hidden="true" />
        Call {siteConfig.phone.display}
      </a>
    </Button>
  </div>
);
