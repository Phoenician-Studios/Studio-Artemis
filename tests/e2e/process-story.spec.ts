import { expect, type Locator, type Page, test } from "@playwright/test";

// The scroll story pins and plays with GSAP ScrollTrigger, which needs a real
// browser, so it is checked here rather than in a unit test.

const FIRST_STEP = "We start by listening.";
const ANSWER_STEP = "It keeps working when you can't.";
const MAX_STORY_SCROLL_PX = 4000;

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

// Scrolls down through the pinned story a little at a time, as a reader
// would, until the step shows. Fails if the story ends without it.
const scrollUntilVisible = async (page: Page, target: Locator) => {
  for (let scrolled = 0; scrolled <= MAX_STORY_SCROLL_PX; scrolled += 200) {
    await scrollToStory(page, scrolled);
    if (await target.isVisible()) return;
  }
  await expect(target).toBeVisible();
};

test.describe("process scroll story", () => {
  test("plays step by step while the section stays pinned on large screens", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The story only pins and plays on large screens.");
    await page.goto("/");

    await scrollToStory(page);
    await expect(stepTitle(page, FIRST_STEP)).toBeVisible();
    await expect(stepTitle(page, ANSWER_STEP)).toBeHidden();

    await scrollUntilVisible(page, stepTitle(page, ANSWER_STEP));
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
