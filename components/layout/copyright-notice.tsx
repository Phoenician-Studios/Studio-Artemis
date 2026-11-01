import { siteConfig } from "@/lib/site-config";

type CopyrightNoticeProps = {
  year: number;
};

export const CopyrightNotice = ({ year }: CopyrightNoticeProps) => (
  <p>
    © {year} {siteConfig.legalName}. All rights reserved.
  </p>
);
