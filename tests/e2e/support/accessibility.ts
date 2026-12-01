import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";
import {
  defaultTheme,
  parseTheme,
  themeStorageKey,
  themes,
  type Theme,
} from "@/lib/theme/theme";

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
  reportName = "axe-results",
) => {
  await waitForTransitions(page);
  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  await testInfo.attach(reportName, {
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

// Switches the theme in place, so open dialogs and wizard steps keep their
// state. The storage event is how another tab's choice arrives, so mounted
// toggles follow along. Pages without a toggle get the attribute directly,
// with transitions held off the way the toggle holds them.
const showTheme = (page: Page, theme: Theme) =>
  page.evaluate(
    ({ key, theme }) => {
      const root = document.documentElement;
      window.dispatchEvent(
        new StorageEvent("storage", { key, newValue: theme }),
      );
      root.dataset.themeSwitching = "";
      root.dataset.theme = theme;
      root.style.colorScheme = theme;
      void document.body.offsetHeight;
      return new Promise((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            delete root.dataset.themeSwitching;
            requestAnimationFrame(resolve);
          }),
        ),
      );
    },
    { key: themeStorageKey, theme },
  );

// Runs axe in each theme, then leaves the page in the theme it started in.
export const expectNoBlockingA11yViolationsInBothThemes = async (
  page: Page,
  testInfo: TestInfo,
) => {
  const startTheme = await page.evaluate(
    () => document.documentElement.dataset.theme,
  );
  for (const theme of themes) {
    await showTheme(page, theme);
    await expectNoBlockingA11yViolations(
      page,
      testInfo,
      `axe-results-${theme}`,
    );
  }
  await showTheme(page, parseTheme(startTheme) ?? defaultTheme);
};
