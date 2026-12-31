import { type RefObject, useEffect } from "react";

const cornerLiftProperty = "--corner-lift";

// Only the last 1% of the screen counts, so the target is "at the bottom"
// while it touches the bottom edge.
const bottomEdge = { rootMargin: "-99% 0px 0px 0px" };

/**
 * Lifts the buttons in the bottom corner by the target's height while the
 * target touches the bottom of the screen, so they never cover it.
 */
export const useCornerLift = (targetRef: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    const { style } = document.documentElement;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries.at(-1);
      if (!latest) return;

      if (latest.isIntersecting) {
        style.setProperty(
          cornerLiftProperty,
          `${latest.boundingClientRect.height}px`,
        );
      } else {
        style.removeProperty(cornerLiftProperty);
      }
    }, bottomEdge);
    observer.observe(target);

    return () => {
      observer.disconnect();
      style.removeProperty(cornerLiftProperty);
    };
  }, [targetRef]);
};
