import Image from "next/image";
import type { ReactNode } from "react";
import type { CaseStudyScreenshot } from "@/lib/content/work";

type ClientSiteExampleProps = {
  screenshot: CaseStudyScreenshot;
  caption: ReactNode;
};

/** A real client's site, standing in for the made-up examples. */
export const ClientSiteExample = ({
  screenshot: { src, alt },
  caption,
}: ClientSiteExampleProps) => (
  <figure className="flex flex-col gap-3">
    <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-secondary">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(min-width: 1248px) 600px, (min-width: 1024px) 50vw, 100vw"
        className="object-cover object-top"
      />
    </div>
    <figcaption className="text-[15px] text-muted-foreground">
      {caption}
    </figcaption>
  </figure>
);
