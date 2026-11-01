import { cacheLife } from "next/cache";
import { CopyrightNotice } from "@/components/layout/copyright-notice";

// Cache Components forbids reading the clock in a prerender unless the value
// is cached. A daily cache keeps the notice in the static HTML and rolls the
// year over within a day of New Year.
export const CurrentCopyrightNotice = async () => {
  "use cache";
  cacheLife("days");

  return <CopyrightNotice year={new Date().getFullYear()} />;
};
