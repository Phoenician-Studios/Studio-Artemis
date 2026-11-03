import { expect, type Page, test } from "@playwright/test";

// The hero's scroll effect is CSS scroll-driven animation, which only a real
// browser runs, so it is checked here rather than in a unit test.

// An element at rest reports "none", or the identity matrix while a scroll
// animation sits at its first keyframe.
const RESTING_TRANSFORMS = ["none", "matrix(1, 0, 0, 1, 0, 0)"];
const SCROLL_PAST_INTRO_PX = 360;

const transformOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluate((element) => getComputedStyle(element).transform);

const scrollPastIntro = async (page: Page) => {
  await page.evaluate((y) => window.scrollTo(0, y), SCROLL_PAST_INTRO_PX);
  // Scroll timelines update on the next frame.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
  );
};

test.describe("hero scroll effect", () => {
  test("the hero copy drifts away as the page scrolls", async ({ page }) => {
    await page.goto("/");
    expect(RESTING_TRANSFORMS).toContain(
      await transformOf(page, "[data-hero-content]"),
    );

    await scrollPastIntro(page);

    await expect
      .poll(async () =>
        RESTING_TRANSFORMS.includes(
          await transformOf(page, "[data-hero-content]"),
        ),
      )
      .toBe(false);
  });

  test("the orbit turns with the scroll on large screens", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The orbit only shows from the lg breakpoint.");
    await page.goto("/");
    expect(RESTING_TRANSFORMS).toContain(
      await transformOf(page, "[data-hero-orbit]"),
    );

    await scrollPastIntro(page);

    await expect
      .poll(async () =>
        RESTING_TRANSFORMS.includes(
          await transformOf(page, "[data-hero-orbit]"),
        ),
      )
      .toBe(false);
  });

  test("nothing moves on scroll for reduced-motion visitors", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await scrollPastIntro(page);

    expect(RESTING_TRANSFORMS).toContain(
      await transformOf(page, "[data-hero-content]"),
    );
  });
});
