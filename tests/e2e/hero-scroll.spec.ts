import { expect, type Page, test } from "@playwright/test";

// The hero's scroll effect is CSS scroll-driven animation, which only a real
// browser runs, so it is checked here rather than in a unit test.

// An element at rest reports "none", or the identity matrix while a scroll
// animation sits at its first keyframe.
const RESTING_TRANSFORMS = ["none", "matrix(1, 0, 0, 1, 0, 0)"];
// Far enough for the story to be under way, but still inside the pin.
const SCROLL_PAST_INTRO_PX = 240;
// Must match the hero-pin-spacer height in app/globals.css.
const HERO_PIN_PX = 360;
// WCAG 2.2.2: motion that starts on its own must stop within five seconds.
const MAX_AUTOPLAY_MS = 5000;
const DESKTOP = { width: 1440, height: 900 };

const transformOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluate((element) => getComputedStyle(element).transform);

const stageTopOf = (page: Page) =>
  page
    .locator("[data-hero-stage]")
    .evaluate((element) => Math.round(element.getBoundingClientRect().top));

const headerBottomOf = (page: Page) =>
  page
    .getByRole("banner")
    .evaluate((element) => Math.round(element.getBoundingClientRect().bottom));

const scrollTo = async (page: Page, y: number) => {
  await page.evaluate((top) => window.scrollTo(0, top), y);
  // Scroll timelines update on the next frame.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
  );
};

const scrollPastIntro = (page: Page) => scrollTo(page, SCROLL_PAST_INTRO_PX);

// The orbit's own loop, as opposed to the scroll-driven animations.
const orbitLoopsOf = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation): animation is CSSAnimation =>
          animation instanceof CSSAnimation &&
          animation.animationName === "orbit",
      )
      .map((animation) => {
        const { duration, iterations } = animation.effect?.getTiming() ?? {};
        return Number(duration) * Number(iterations);
      }),
  );

const finishOrbitLoops = (page: Page) =>
  page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (
        animation instanceof CSSAnimation &&
        animation.animationName === "orbit"
      ) {
        animation.finish();
      }
    }
  });

// Chips that leave the visible hero: below the sticky header and inside the
// window.
const chipsOutsideHero = (page: Page) =>
  page.evaluate(() => {
    const headerBottom =
      document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const chips = document.querySelectorAll("[data-orbit-chip]");
    return Array.from(chips).flatMap((chip) => {
      const box = chip.getBoundingClientRect();
      const fits =
        box.top >= headerBottom &&
        box.bottom <= window.innerHeight &&
        box.left >= 0 &&
        box.right <= document.documentElement.clientWidth;
      return fits ? [] : [chip.textContent];
    });
  });

test.describe("hero scroll effect", () => {
  test("the hero copy drifts away as the page scrolls", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The scroll story only plays on large screens.");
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

  test("the hero holds in place while the story plays on large screens", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The hero only pins from the lg breakpoint.");
    await page.goto("/");

    await scrollPastIntro(page);

    expect(await stageTopOf(page)).toBe(await headerBottomOf(page));
  });

  test("on a window too short for the whole hero, it scrolls normally and its buttons can be reached", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto("/");

    const cta = page
      .locator("#top")
      .getByRole("link", { name: "Book a free discovery call" });
    await cta.scrollIntoViewIfNeeded();

    await expect(cta).toBeVisible();
    expect(RESTING_TRANSFORMS).toContain(
      await transformOf(page, "[data-hero-content]"),
    );
  });

  test("nothing moves or pins on scroll for reduced-motion visitors", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await scrollPastIntro(page);

    expect(RESTING_TRANSFORMS).toContain(
      await transformOf(page, "[data-hero-content]"),
    );
    expect(await stageTopOf(page)).toBeLessThan(await headerBottomOf(page));
  });

  test("the orbit stops turning on its own within five seconds", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The orbit only shows from the lg breakpoint.");
    await page.goto("/");

    const loops = await orbitLoopsOf(page);

    expect(loops.length).toBeGreaterThan(0);
    for (const runtimeMs of loops) {
      expect(runtimeMs).toBeLessThanOrEqual(MAX_AUTOPLAY_MS);
    }
  });

  test("the orbit does not turn at all for reduced-motion visitors", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The orbit only shows from the lg breakpoint.");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    expect(await orbitLoopsOf(page)).toEqual([]);
  });

  test("the orbit's chips stay inside the visible hero while it pins", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The orbit only shows from the lg breakpoint.");
    await page.setViewportSize(DESKTOP);
    await page.goto("/");
    await expect(page.locator("[data-orbit-chip]").first()).toBeAttached();

    for (const scrollY of [0, HERO_PIN_PX / 2, HERO_PIN_PX]) {
      await page.reload();
      await scrollTo(page, scrollY);
      // Where the loop starts and where it comes to rest.
      expect(await chipsOutsideHero(page)).toEqual([]);
      await finishOrbitLoops(page);
      expect(await chipsOutsideHero(page)).toEqual([]);
    }
  });

  test("the next section arrives as soon as the hero copy has gone", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The hero only pins from the lg breakpoint.");
    await page.setViewportSize(DESKTOP);
    await page.goto("/");

    await scrollTo(page, HERO_PIN_PX);

    await expect(page.locator("[data-hero-content]")).toBeHidden();
    const nextSectionTop = await page
      .locator("#services")
      .evaluate((element) => Math.round(element.getBoundingClientRect().top));
    expect(nextSectionTop).toBeLessThanOrEqual(DESKTOP.height);
  });
});
