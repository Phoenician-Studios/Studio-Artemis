"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect } from "react";
import {
  startGoogleAnalytics,
  trackEvent,
  trackPageView,
} from "@/lib/analytics/google-analytics";
import { isMeasuredPath } from "@/lib/analytics/measured-paths";
import { siteConfig } from "@/lib/site-config";

type GoogleAnalyticsProps = {
  measurementId: string;
  bookingUrl?: string;
};

/** Counts visits to the public pages, and taps on the phone and booking links. */
export const GoogleAnalytics = ({
  measurementId,
  bookingUrl,
}: GoogleAnalyticsProps) => {
  const pathname = usePathname();
  const isMeasured = isMeasuredPath(pathname);

  useEffect(() => {
    if (!isMeasured) return;
    startGoogleAnalytics(measurementId);
    trackPageView();
  }, [isMeasured, measurementId, pathname]);

  // One listener for the whole page, so every phone link counts, wherever it
  // is, and server components can keep rendering plain links.
  useEffect(() => {
    const countLinkClick = ({ target }: MouseEvent) => {
      const link = target instanceof Element && target.closest("a");
      if (!link) return;
      const href = link.getAttribute("href");
      if (href === siteConfig.phone.href) trackEvent("phone_click");
      if (bookingUrl && href === bookingUrl) trackEvent("booking_click");
    };
    document.addEventListener("click", countLinkClick, { capture: true });
    return () =>
      document.removeEventListener("click", countLinkClick, { capture: true });
  }, [bookingUrl]);

  if (!isMeasured) return null;

  return (
    <Script
      src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
    />
  );
};
