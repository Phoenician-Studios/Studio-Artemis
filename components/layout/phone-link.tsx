import { PhoneIcon } from "@heroicons/react/24/outline";
import type { ComponentProps } from "react";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

type PhoneLinkProps = Omit<ComponentProps<"a">, "href" | "children"> & {
  showIcon?: boolean;
};

/** The studio phone number as a tap-to-call link. */
export const PhoneLink = ({
  showIcon = false,
  className,
  ...props
}: PhoneLinkProps) => (
  <a
    href={siteConfig.phone.href}
    className={cn(showIcon && "inline-flex items-center gap-1.5", className)}
    {...props}
  >
    {showIcon && <PhoneIcon aria-hidden="true" className="size-4 shrink-0" />}
    {siteConfig.phone.display}
  </a>
);
