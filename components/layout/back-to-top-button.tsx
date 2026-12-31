"use client";

import { ArrowUpIcon } from "@heroicons/react/24/outline";
import { useSyncExternalStore } from "react";
import { cornerButtonClassName } from "@/components/layout/corner-button-class-name";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const subscribeToScroll = (onChange: () => void) => {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
};

const isPastFirstScreen = () => window.scrollY > window.innerHeight;
const isPastFirstScreenOnServer = () => false;

// The button goes away at the top. Without this, the next Tab would continue
// from where the button was, at the end of the page.
const restartKeyboardNavigation = () => {
  document.body.tabIndex = -1;
  document.body.focus({ preventScroll: true });
  document.body.removeAttribute("tabindex");
};

const goToTop = () => {
  const isMotionReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  restartKeyboardNavigation();
  window.scrollTo({ top: 0, behavior: isMotionReduced ? "instant" : "smooth" });
};

type BackToTopButtonProps = { className?: string };

/** Shows in the corner once the visitor is more than one screen down. */
export const BackToTopButton = ({ className }: BackToTopButtonProps) => {
  const isVisible = useSyncExternalStore(
    subscribeToScroll,
    isPastFirstScreen,
    isPastFirstScreenOnServer,
  );

  if (!isVisible) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Back to top"
      title="Back to top"
      onClick={goToTop}
      className={cn(cornerButtonClassName, "z-20 size-12 bg-card", className)}
    >
      <ArrowUpIcon aria-hidden="true" />
    </Button>
  );
};
