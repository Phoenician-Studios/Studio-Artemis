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
