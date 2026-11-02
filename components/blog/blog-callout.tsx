import Link from "next/link";
import { PhoneLink } from "@/components/layout/phone-link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { startProjectLink } from "@/lib/site-config";

export const BlogCallout = () => (
  <Card className="mt-12 gap-4 p-7 sm:p-9">
    <h2 className="font-heading text-[26px] font-bold">
      Not sure what you need?
    </h2>
    <p className="text-muted-foreground">
      Tell us about your business and we&apos;ll suggest the simplest setup that
      gets you calls. No pressure, no jargon.
    </p>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
      <Button asChild>
        <Link href={startProjectLink.href}>{startProjectLink.label}</Link>
      </Button>
      <PhoneLink
        showIcon
        className="text-primary underline-offset-4 hover:text-primary-hover hover:underline"
      />
    </div>
  </Card>
);
