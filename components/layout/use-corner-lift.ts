import { type RefObject, useEffect } from "react";

const cornerLiftProperty = "--corner-lift";

// Reports when the target starts to show and when all of it shows.
const anyOrAll = { threshold: [0, 1] };

const isCutOffAtBottom = ({
  isIntersecting,
  boundingClientRect,
  intersectionRect,
}: IntersectionObserverEntry) =>
  isIntersecting && boundingClientRect.bottom > intersectionRect.bottom;

/**
 * Lifts the buttons in the bottom corner by the target's height while the
 * bottom of the screen cuts the target off, so they don't cover it. A bar held
 * just above the edge needs a target that reaches past the edge.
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
      const latest = entries.at(-1);
      if (!latest) return;

      isAtBottom = isCutOffAtBottom(latest);
      updateLift();
    }, anyOrAll);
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
