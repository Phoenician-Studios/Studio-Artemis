import { CopyrightNotice } from "@/components/layout/copyright-notice";

export const CurrentCopyrightNotice = () => (
  <CopyrightNotice year={new Date().getFullYear()} />
);
