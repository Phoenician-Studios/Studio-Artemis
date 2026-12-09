import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  SCROLL_PER_STEP_PX,
  STEP_SPAN,
  SWAP_DURATION,
} from "@/components/marketing/process-story-pacing";
import { isProcessStepId, type ProcessStepId } from "@/lib/content/process";

gsap.registerPlugin(ScrollTrigger);

/** Where the story pins and plays: large, tall-enough screens with motion. */
export const STORY_MEDIA_QUERY =
  "(min-width: 64rem) and (min-height: 45rem) and (prefers-reduced-motion: no-preference)";

/** Where motion is allowed at all; outside the story, scenes play in view. */
export const MOTION_MEDIA_QUERY = "(prefers-reduced-motion: no-preference)";

// How far into the viewport a scene's top must be before it plays.
const SCENE_IN_VIEW_START = "top 80%";

type StepTween = (step: HTMLElement, timeline: gsap.core.Timeline) => void;

const all = (scope: Element, selector: string) =>
  gsap.utils.toArray<HTMLElement>(selector, scope);

const siteHeaderHeight = () =>
  document.querySelector("header")?.getBoundingClientRect().height ?? 0;

// What plays inside each scene once its step is on screen, keyed by step id.
const sceneTweens: Partial<Record<ProcessStepId, StepTween>> = {
  design: (step, timeline) => {
    timeline.from(all(step, "[data-story-block]"), {
      autoAlpha: 0,
      y: 18,
      stagger: 0.08,
      duration: 0.3,
    });
  },
  build: (step, timeline) => {
    timeline.fromTo(
      all(step, "[data-story-reveal]"),
      { clipPath: "inset(0% 0% 100% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8 },
    );
  },
  launch: (step, timeline) => {
    timeline.from(all(step, "[data-story-phone]"), {
      autoAlpha: 0,
      y: 80,
      duration: 0.6,
    });
  },
  answer: (step, timeline) => {
    timeline
      .from(all(step, "[data-story-chat] li"), {
        autoAlpha: 0,
        y: 16,
        stagger: 0.25,
        duration: 0.3,
      })
      .from(all(step, "[data-story-booked]"), {
        autoAlpha: 0,
        y: 16,
        duration: 0.3,
      });
  },
  mark: (step, timeline) => {
    timeline
      .from(all(step, "[data-story-arrow-in]"), {
        x: -320,
        y: 160,
        rotate: -30,
        autoAlpha: 0,
        duration: 0.6,
      })
      .fromTo(
        all(step, "[data-story-ripple]"),
        { scale: 0.4, autoAlpha: 0.9 },
        { scale: 3, autoAlpha: 0, duration: 0.5 },
      );
  },
};

const addSceneTweens = (step: HTMLElement, timeline: gsap.core.Timeline) => {
  const stepId = step.dataset.processStep;
  if (isProcessStepId(stepId)) sceneTweens[stepId]?.(step, timeline);
};

// Only the pinned story holds the button back until its scene lands. In the
// plain list the button sits above the scene, so hiding it would hide a
// button the visitor can already see.
const revealStoryCta = (step: HTMLElement, timeline: gsap.core.Timeline) => {
  const cta = all(step, "[data-story-cta]");
  if (cta.length === 0) return;
  timeline.from(cta, {
    autoAlpha: 0,
    y: 16,
    duration: 0.3,
  });
};

const moveRailArrowTo = (
  root: Element,
  index: number,
  timeline: gsap.core.Timeline,
  at: number,
) => {
  const label = all(root, "[data-story-rail-label]")[index];
  const arrow = root.querySelector("[data-story-rail-arrow]");
  if (!label || !arrow) return;

  timeline
    .to(
      arrow,
      {
        y: () => label.offsetTop + label.offsetHeight / 2,
        duration: SWAP_DURATION,
      },
      at,
    )
    // A number, not a color: GSAP would bake the current theme's color into
    // the label, and it would keep it after a theme switch.
    .to(label, { "--rail-reached": 1, duration: SWAP_DURATION }, at);
};

/**
 * Pins the stage and plays the steps one after another as the page scrolls.
 * Returns a cleanup; the GSAP context reverts every tween and the pin.
 */
export const playProcessStory = (root: HTMLElement) => {
  const stage = root.querySelector<HTMLElement>("[data-process-stage]");
  const steps = all(root, "[data-process-step]");
  if (!stage || steps.length === 0) return () => undefined;

  root.dataset.story = "playing";
  gsap.set(steps.slice(1), { autoAlpha: 0, y: 32 });

  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: stage,
      pin: true,
      start: () => `top ${siteHeaderHeight()}px`,
      end: () => `+=${steps.length * SCROLL_PER_STEP_PX}`,
      scrub: 0.6,
      invalidateOnRefresh: true,
    },
  });

  steps.forEach((step, index) => {
    const start = index * STEP_SPAN;
    const previous = steps[index - 1];
    if (previous) {
      timeline
        .to(previous, { autoAlpha: 0, y: -32, duration: SWAP_DURATION }, start)
        .fromTo(
          step,
          { autoAlpha: 0, y: 32 },
          { autoAlpha: 1, y: 0, duration: SWAP_DURATION },
          start + SWAP_DURATION,
        );
    }
    moveRailArrowTo(root, index, timeline, start);

    const scene = gsap.timeline({ defaults: { ease: "none" } });
    addSceneTweens(step, scene);
    revealStoryCta(step, scene);
    timeline.add(scene, start + SWAP_DURATION * 2);
  });
  // Keep the last step on screen for a full span before the pin releases.
  timeline.to({}, { duration: STEP_SPAN }, (steps.length - 1) * STEP_SPAN);

  return () => {
    delete root.dataset.story;
  };
};

/**
 * Plays each scene's animation once, when it scrolls into view, for screens
 * too small for the pinned story. Returns a cleanup like playProcessStory.
 */
export const playProcessScenesInView = (root: HTMLElement) => {
  root.dataset.story = "scenes";

  all(root, "[data-process-step]").forEach((step) => {
    // The ScrollTrigger holds the timeline until the scene is in view; the
    // .from() start poses apply straight away, so nothing flashes first.
    const scene = gsap.timeline({
      defaults: { ease: "power2.out" },
      scrollTrigger: {
        trigger: step.querySelector("[data-process-scene]") ?? step,
        start: SCENE_IN_VIEW_START,
        once: true,
      },
    });
    addSceneTweens(step, scene);
  });

  return () => {
    delete root.dataset.story;
  };
};
