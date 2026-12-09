import { expect, type Page, test } from "@playwright/test";
import { scrollOffsetShowingStep } from "@/components/marketing/process-story-pacing";

// The scroll story pins and plays with GSAP ScrollTrigger, which needs a real
// browser, so it is checked here rather than in a unit test.

const FIRST_STEP = "We start by listening.";
const ANSWER_STEP = "It keeps working when you can't.";

const stepTitle = (page: Page, name: string) =>
  page
    .getByRole("list", { name: "How a project goes" })
    .getByRole("heading", { level: 3, name });

const scrollToStory = async (page: Page, extraPx = 0) => {
  await page.evaluate((extra) => {
    const story = document.querySelector("#process");
    if (!story) throw new Error("No #process section on the page.");
    const top = story.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + extra);
  }, extraPx);
};

// Scrolls to where the timeline shows the step fully. The scrub trails the
// scroll, so callers wait with auto-retrying asserts rather than checking at
// once; checking straight away raced the scrub and skipped steps.
const scrollToStep = async (page: Page, index: number) => {
  const offset = scrollOffsetShowingStep(index);
  await page.evaluate((offsetFromPinStart) => {
    const stage = document.querySelector("[data-process-stage]");
    if (!stage) throw new Error("No pinned stage on the page.");
    // Once pinned, the stage moves; its spacer keeps the original position.
    const anchor = stage.closest(".pin-spacer") ?? stage;
    const header = document.querySelector("header");
    const pinStart =
      anchor.getBoundingClientRect().top +
      window.scrollY -
      (header?.getBoundingClientRect().height ?? 0);
    window.scrollTo(0, pinStart + offsetFromPinStart);
  }, offset);
};

test.describe("process scroll story", () => {
  test("plays step by step while the section stays pinned on large screens", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The story only pins and plays on large screens.");
    await page.goto("/");
    await expect(page.locator('[data-story="playing"]')).toBeAttached();

    await scrollToStory(page);
    await expect(stepTitle(page, FIRST_STEP)).toBeVisible();
    await expect(stepTitle(page, ANSWER_STEP)).toBeHidden();

    const steps = page.locator("[data-process-step]");
    const stepCount = await steps.count();
    for (let index = 1; index < stepCount; index += 1) {
      await scrollToStep(page, index);
      await expect(steps.nth(index)).toBeVisible();
      await expect(steps.nth(index - 1)).toBeHidden();
    }

    const answerIndex = await steps.evaluateAll((elements) =>
      elements.findIndex(
        (element) =>
          element instanceof HTMLElement &&
          element.dataset.processStep === "answer",
      ),
    );
    expect(
      answerIndex,
      'no [data-process-step="answer"] on the page',
    ).toBeGreaterThanOrEqual(0);
    await scrollToStep(page, answerIndex);
    await expect(stepTitle(page, ANSWER_STEP)).toBeVisible();
    await expect(stepTitle(page, FIRST_STEP)).toBeHidden();

    const headerBottom = await page
      .getByRole("banner")
      .evaluate((element) =>
        Math.round(element.getBoundingClientRect().bottom),
      );
    const storyTop = await page
      .locator("[data-process-stage]")
      .evaluate((element) => Math.round(element.getBoundingClientRect().top));
    expect(storyTop).toBe(headerBottom);
  });

  // Steps stack in a fixed-height stage and scrolling drives the timeline,
  // so anything taller than the stage could never be scrolled into view.
  for (const viewport of [
    { width: 1024, height: 720 },
    { width: 1280, height: 720 },
  ]) {
    test(`every step fits inside the pinned stage at ${viewport.width}x${viewport.height}`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, "The story only pins and plays on large screens.");
      await page.setViewportSize(viewport);
      await page.goto("/");
      // The steps only stack into the stage once the story starts playing.
      await expect(page.locator('[data-story="playing"]')).toBeAttached();
      await scrollToStory(page);
      // Measure the resting layout, not the start poses of entrance tweens.
      await page.addStyleTag({
        content:
          "[data-process-step], [data-process-step] * { transform: none !important; }",
      });

      const overflows = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll<HTMLElement>("[data-process-step]"),
        ).flatMap((step) => {
          // Relative to the step, so the steps' own slide-in offsets cancel.
          const box = step.getBoundingClientRect();
          return Array.from(step.querySelectorAll("*"))
            .map((element) => element.getBoundingClientRect())
            .filter((rect) => rect.bottom - box.top > box.height + 1)
            .map(() => step.dataset.processStep);
        }),
      );

      expect([...new Set(overflows)]).toEqual([]);
    });
  }

  test("shows every step as a readable list for reduced-motion visitors", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await scrollToStory(page);

    for (const name of [FIRST_STEP, ANSWER_STEP]) {
      const title = stepTitle(page, name);
      await title.scrollIntoViewIfNeeded();
      await expect(title).toBeVisible();
    }
  });

  test("plays the closing scene as it scrolls into view on phones", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Covers the phone layout.");
    await page.goto("/");
    await expect(page.locator('[data-story="scenes"]')).toBeAttached();

    const arrow = page.locator("[data-story-arrow-in]");
    await expect(arrow).toBeHidden();

    await arrow.scrollIntoViewIfNeeded();
    await expect(arrow).toBeVisible();
    await expect
      .poll(() =>
        arrow.evaluate((element) => getComputedStyle(element).opacity),
      )
      .toBe("1");
    // The scene must not push the page wider than the phone while it plays.
    const overflowsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowsSideways).toBe(false);
  });

  test("keeps the closing button visible on phones before its scene plays", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Covers the phone layout.");
    await page.goto("/");
    await expect(page.locator('[data-story="scenes"]')).toBeAttached();

    const cta = page
      .locator("#process")
      .getByRole("link", { name: "Book a free discovery call" });
    // Not scrolled yet, so the mark scene hasn't played; the button must not
    // wait for it.
    await expect(page.locator("[data-story-arrow-in]")).toBeHidden();
    await expect(cta).toHaveCSS("opacity", "1");
  });

  test("shows every step as a readable list on phones", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Covers the phone layout.");
    await page.goto("/");

    for (const name of [FIRST_STEP, ANSWER_STEP]) {
      const title = stepTitle(page, name);
      await title.scrollIntoViewIfNeeded();
      await expect(title).toBeVisible();
    }
  });
});
