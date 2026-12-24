import { EnvelopeIcon, PhoneIcon } from "@heroicons/react/24/outline";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { siteConfig } from "@/lib/site-config";

type ContactDetailProps = {
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: ReactNode;
};

const ContactDetail = ({ href, icon: Icon, children }: ContactDetailProps) => (
  <li>
    <a
      href={href}
      className="inline-flex items-center gap-2.5 py-1 transition-colors hover:text-primary"
    >
      <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
      {children}
    </a>
  </li>
);

/** The phone number and email written out, for copying or tapping. */
export const ContactDetails = () => (
  <ul className="flex flex-col gap-1 text-muted-foreground">
    <ContactDetail href={siteConfig.phone.href} icon={PhoneIcon}>
      {siteConfig.phone.display}
    </ContactDetail>
    <ContactDetail href={`mailto:${siteConfig.email}`} icon={EnvelopeIcon}>
      {siteConfig.email}
    </ContactDetail>
  </ul>
);
