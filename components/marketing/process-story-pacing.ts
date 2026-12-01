// Pacing of the pinned process story, kept free of GSAP and content imports so
// the Playwright spec can share it with the timeline.

// Scroll distance per step while pinned. Long enough to read each step.
export const SCROLL_PER_STEP_PX = 520;
// Timeline units. Every step gets the same span, so the same scroll distance,
// however much its scene plays; the swap fades out, then in, without overlap.
export const STEP_SPAN = 2.5;
export const SWAP_DURATION = 0.3;

/**
 * Scroll distance past the pin's start at which a step is fully on screen:
 * midway between the end of its fade-in and the start of the next swap. Lets
 * tests jump to a step and wait for the scrub, instead of racing it.
 */
export const scrollOffsetShowingStep = (index: number) => {
  const fullyShown = SWAP_DURATION * 2;
  const midHold = (fullyShown + STEP_SPAN) / 2;
  return (index + midHold / STEP_SPAN) * SCROLL_PER_STEP_PX;
};
