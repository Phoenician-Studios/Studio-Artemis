"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { restoreTheme } from "@/components/theme/theme-store";
import { themeScript } from "@/lib/theme/theme-script";

const subscribeToNothing = () => () => {};

/**
 * The blocking theme script for <head>. It only does its job in the server
 * HTML. When React builds the root layout on the client (an error boundary
 * re-rendering it), a client-made <script> would never run and React warns
 * about it, so it becomes an inert data block there and the saved theme is
 * applied in a layout effect instead, still before paint. Hydration uses the
 * server snapshot, so the markup matches.
 */
export const ThemeScript = () => {
  const isServerHtml = useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true,
  );

  // Also undoes React's dev remount, which resets <html> to its JSX
  // attributes and drops the theme the script set.
  useLayoutEffect(restoreTheme, []);

  return (
    <script
      type={isServerHtml ? undefined : "application/json"}
      dangerouslySetInnerHTML={{ __html: themeScript }}
    />
  );
};
