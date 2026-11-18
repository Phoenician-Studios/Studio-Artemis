import { expect, test, type Page } from "@playwright/test";
import { expectNoBlockingA11yViolations } from "./support/accessibility";
import { newAccount, signIn, uniqueSuffix } from "./support/accounts";
import { createAdminAccount } from "./support/emulators";
import { say, stubSpeech } from "./support/speech";

// The model behind the receptionist is the stand-in started by
// playwright.config.ts; it books a discovery call for whoever "book ... for
// <name>" names.
// Every test runs against one dev server from one address, so each gets its
// own client IP to stay under the per-IP call limit.
test.beforeEach(async ({ page }) => {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}`,
  });
});

const transcriptOf = (page: Page) =>
  page.getByRole("log", { name: "Call transcript" });

const callStatus = (page: Page) =>
  page.locator("section#demo").getByRole("status");

test("a visitor talks to the receptionist and books a discovery call", async ({
  page,
}, testInfo) => {
  const callerName = `Ada ${uniqueSuffix()}`;
  await stubSpeech(page, { recognition: true });
  await page.goto("/ai-assistants");
  await expect(
    page.getByRole("heading", { name: "Call our AI receptionist" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Start a call" }).click();
  await expect(transcriptOf(page)).toContainText(
    "thanks for calling Studio Artemis",
  );
  await expect(callStatus(page)).toHaveText("Listening…");

  await say(page, "What do you build?");
  await expect(transcriptOf(page)).toContainText(
    "We build websites, web apps and AI assistants.",
  );
  await expect(callStatus(page)).toHaveText("Listening…");
  await expectNoBlockingA11yViolations(page, testInfo);

  await say(page, `Book a discovery call for ${callerName}`);
  await expect(transcriptOf(page)).toContainText(
    "You're all set. The team will confirm the time with you.",
  );

  await page.getByRole("button", { name: "Hang up" }).click();
  const summary = page.getByRole("region", { name: "Call summary" });
  await expect(summary).toContainText(
    "The caller asked about Studio Artemis and talked to the receptionist.",
  );
  await expect(summary).toContainText("Discovery call requested");
  await expect(summary).toContainText(callerName);
  await expect(callStatus(page)).toHaveText("Call ended");
  await expectNoBlockingA11yViolations(page, testInfo);

  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  await signIn(page, admin, "/admin/calls");
  await expect(page).toHaveURL("/admin/calls");
  await page.getByRole("link", { name: callerName }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: callerName }),
  ).toBeVisible();
  await expect(transcriptOf(page)).toContainText("What do you build?");
  await expect(page.getByText("Friday morning")).toBeVisible();
  await expect(
    page.getByText(
      "The caller asked about Studio Artemis and talked to the receptionist.",
    ),
  ).toBeVisible();
});

test("the receptionist hangs up when the caller says goodbye", async ({
  page,
}) => {
  await stubSpeech(page, { recognition: true });
  await page.goto("/ai-assistants");
  await page.getByRole("button", { name: "Start a call" }).click();
  await expect(callStatus(page)).toHaveText("Listening…");

  await say(page, "That's all, bye.");

  await expect(transcriptOf(page)).toContainText(
    "Thanks for calling. Goodbye!",
  );
  await expect(callStatus(page)).toHaveText("Call ended");
  await expect(page.getByRole("button", { name: "Call again" })).toBeVisible();
});

test("visitors without speech recognition type instead", async ({ page }) => {
  await stubSpeech(page, { recognition: false });
  await page.goto("/ai-assistants");
  await page.getByRole("button", { name: "Start a call" }).click();
  await expect(callStatus(page)).toHaveText("Your turn. Type a message.");

  await page.getByLabel("Your message").fill("What do you build?");
  await page.getByRole("button", { name: "Send" }).click();

  await expect(transcriptOf(page)).toContainText(
    "We build websites, web apps and AI assistants.",
  );
  await page.getByRole("button", { name: "Hang up" }).click();
  await expect(
    page.getByRole("region", { name: "Call summary" }),
  ).toBeVisible();
});
