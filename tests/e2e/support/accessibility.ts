import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const blockingImpacts = new Set(["serious", "critical"]);

// Mid-transition colors (a dialog fading in) would fail contrast checks.
// Endless animations, like loading skeletons, are left running, and so are
// scroll-driven ones (the hero's exit), which only advance when the page
// scrolls and would never finish.
const waitForTransitions = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.timeline === document.timeline &&
            animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        // A canceled animation (its element re-rendered) rejects; that's done too.
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );

// Fails on serious and critical WCAG A/AA violations. The full report is
// attached either way, so minor findings stay visible without blocking.
export const expectNoBlockingA11yViolations = async (
  page: Page,
  testInfo: TestInfo,
) => {
  await waitForTransitions(page);
  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  await testInfo.attach("axe-results", {
    body: JSON.stringify(results.violations, null, 2),
    contentType: "application/json",
  });

  const blocking = results.violations
    .filter(({ impact }) => impact && blockingImpacts.has(impact))
    .map(({ id, impact, help, nodes }) => ({
      id,
      impact,
      help,
      nodes: nodes.map(({ target, failureSummary }) => ({
        target: target.join(" "),
        failureSummary,
      })),
    }));
  expect(blocking).toEqual([]);
};
