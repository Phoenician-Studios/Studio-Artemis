"use client";

import { useSyncExternalStore } from "react";
import {
  defaultTheme,
  parseTheme,
  themeCookie,
  themeStorageKey,
  type Theme,
} from "@/lib/theme/theme";

// `data-theme` on <html> is the source of truth: the inline script sets it
// before first paint, and every toggle on the page reads it through
// `useTheme`.

const themeChangeEvent = "studio-artemis-themechange";

const currentTheme = (): Theme =>
  parseTheme(document.documentElement.dataset.theme) ?? defaultTheme;

// Without this, every element with a color transition fades on its own clock
// and the page swaps theme in patches. globals.css turns transitions off while
// the attribute is on. Reading layout restyles the whole page at once, and the
// attribute stays for two frames so nothing restyles after it is gone.
const switchWithoutTransitions = (change: () => void) => {
  const root = document.documentElement;
  root.dataset.themeSwitching = "";
  change();
  void document.body.offsetHeight;
  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => delete root.dataset.themeSwitching),
  );
};

const applyTheme = (theme: Theme) => {
  const root = document.documentElement;
  switchWithoutTransitions(() => {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  });
  window.dispatchEvent(new Event(themeChangeEvent));
};

const readLocalStorage = () => {
  try {
    return parseTheme(window.localStorage.getItem(themeStorageKey));
  } catch {
    // Storage blocked: the cookie still remembers the choice.
    return null;
  }
};

const writeLocalStorage = (theme: Theme) => {
  try {
    window.localStorage.setItem(themeStorageKey, theme);
  } catch {
    // Storage blocked: the cookie still remembers the choice.
  }
};

const themeCookiePattern = new RegExp(`(?:^|;\\s*)${themeStorageKey}=([^;]*)`);

const readCookie = () =>
  parseTheme(document.cookie.match(themeCookiePattern)?.[1]);

/** The saved theme, read in the same order as the inline script. */
export const storedTheme = (): Theme =>
  readCookie() ?? readLocalStorage() ?? defaultTheme;

/**
 * Puts the saved theme back on <html> where the inline script didn't run or
 * was undone: a client-built root layout, or React's dev remount, which resets
 * <html> to its JSX attributes.
 */
export const restoreTheme = () => {
  const theme = storedTheme();
  if (theme !== currentTheme()) {
    applyTheme(theme);
    return;
  }
  document.documentElement.style.colorScheme = theme;
};

export const setTheme = (theme: Theme) => {
  applyTheme(theme);
  document.cookie = themeCookie(theme, window.location.protocol === "https:");
  writeLocalStorage(theme);
};

const subscribe = (onChange: () => void) => {
  // Another tab picked a theme; its cookie is already shared with this one.
  const followOtherTab = (event: StorageEvent) => {
    if (event.key !== themeStorageKey) return;
    const theme = parseTheme(event.newValue);
    if (theme && theme !== currentTheme()) applyTheme(theme);
  };
  window.addEventListener(themeChangeEvent, onChange);
  window.addEventListener("storage", followOtherTab);
  return () => {
    window.removeEventListener(themeChangeEvent, onChange);
    window.removeEventListener("storage", followOtherTab);
  };
};

// The server can't see the saved choice, so it renders the default; React
// re-renders with the real theme right after hydrating, without a mismatch.
const serverTheme = () => defaultTheme;

export const useTheme = () =>
  useSyncExternalStore(subscribe, currentTheme, serverTheme);
