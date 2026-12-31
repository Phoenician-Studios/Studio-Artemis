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
    let isAtBottom = false;

    const updateLift = () => {
      if (!isAtBottom) {
        style.removeProperty(cornerLiftProperty);
        return;
      }
      const { height } = target.getBoundingClientRect();
      style.setProperty(cornerLiftProperty, `${height}px`);
    };

    const positionObserver = new IntersectionObserver((entries) => {
      isAtBottom = entries.at(-1)?.isIntersecting ?? false;
      updateLift();
    }, bottomEdge);
    // The target's text can wrap while it stays at the bottom.
    const sizeObserver = new ResizeObserver(updateLift);
    positionObserver.observe(target);
    sizeObserver.observe(target);

    return () => {
      positionObserver.disconnect();
      sizeObserver.disconnect();
      style.removeProperty(cornerLiftProperty);
    };
  }, [targetRef]);
};
