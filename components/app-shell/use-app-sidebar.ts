"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

// Links inside the sidebar close it on mobile once chosen. Outside a shell
// (in tests, or a static fallback) there is nothing to close.
export const SidebarCloseContext = createContext<() => void>(() => {});

export const useCloseSidebar = () => use(SidebarCloseContext);

// Matches Tailwind's `lg` breakpoint, where the sidebar is always shown.
const desktopQuery = "(min-width: 64rem)";

const useCloseOnEscape = (isOpen: boolean, onEscape: () => void) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onEscape]);
};

// The page behind the open drawer shouldn't scroll under the user's thumb.
const useLockPageScroll = (isLocked: boolean) => {
  useEffect(() => {
    if (!isLocked) return;
    const { style } = document.documentElement;
    const previousOverflow = style.overflow;
    style.overflow = "hidden";
    return () => {
      style.overflow = previousOverflow;
    };
  }, [isLocked]);
};

// Widening past the breakpoint shows the sidebar inline, so a drawer left
// open would otherwise keep the page inert and unscrollable.
const useCloseOnDesktop = (close: () => void) => {
  useEffect(() => {
    const desktop = window.matchMedia(desktopQuery);
    const handleChange = () => {
      if (desktop.matches) close();
    };
    desktop.addEventListener("change", handleChange);
    return () => desktop.removeEventListener("change", handleChange);
  }, [close]);
};

export const useMobileSidebar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((open) => !open), []);
  const closeAndRefocus = useCallback(() => {
    setIsOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  useCloseOnEscape(isOpen, closeAndRefocus);
  useLockPageScroll(isOpen);
  useCloseOnDesktop(close);

  return { isOpen, close, toggle, menuButtonRef };
};
