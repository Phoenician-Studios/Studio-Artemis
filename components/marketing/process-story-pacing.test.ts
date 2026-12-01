import { describe, expect, it } from "vitest";
import {
  STEP_SPAN,
  SWAP_DURATION,
  scrollOffsetShowingStep,
} from "@/components/marketing/process-story-pacing";

describe("scrollOffsetShowingStep", () => {
  it("lands past the first step's start, before the second step's", () => {
    const first = scrollOffsetShowingStep(0);
    const second = scrollOffsetShowingStep(1);

    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(second);
  });

  it("moves one step's worth of scroll per step", () => {
    const stepDistance =
      scrollOffsetShowingStep(1) - scrollOffsetShowingStep(0);

    expect(scrollOffsetShowingStep(4) - scrollOffsetShowingStep(3)).toBeCloseTo(
      stepDistance,
    );
  });

  // The step fades in over the first two swaps of its span and starts fading
  // out when the next span begins; the offset must sit in the gap between.
  it("sits where the step has fully faded in and the next has not started", () => {
    const stepDistance =
      scrollOffsetShowingStep(1) - scrollOffsetShowingStep(0);
    const withinStep = scrollOffsetShowingStep(2) / stepDistance - 2;

    expect(withinStep).toBeGreaterThan((SWAP_DURATION * 2) / STEP_SPAN);
    expect(withinStep).toBeLessThan(1);
  });
});
